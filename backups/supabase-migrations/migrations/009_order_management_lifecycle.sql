-- ============================================================================
-- The Sweet Fix – Home Bakes
-- Migration 009: 7-Stage Order Lifecycle, Status History, Stock Restore,
--                Refund Tracking & Supabase Realtime
-- ============================================================================

-- 1. Migrate legacy order statuses to the 7 canonical order statuses
ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_status_check;

UPDATE public.orders
SET status = CASE status
  WHEN 'pending' THEN 'order_placed'
  WHEN 'baking' THEN 'baking_in_progress'
  WHEN 'ready' THEN 'packed'
  WHEN 'dispatched' THEN 'out_for_delivery'
  WHEN 'completed' THEN 'delivered'
  ELSE status
END;

ALTER TABLE public.orders
  ALTER COLUMN status SET DEFAULT 'order_placed',
  ADD CONSTRAINT orders_status_check CHECK (
    status IN (
      'order_placed',
      'confirmed',
      'baking_in_progress',
      'packed',
      'out_for_delivery',
      'delivered',
      'cancelled'
    )
  ),
  ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. Extend payments table for refund tracking
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (refund_amount >= 0),
  ADD COLUMN IF NOT EXISTS refund_status TEXT NOT NULL DEFAULT 'none'
    CHECK (refund_status IN ('none', 'pending', 'processed')),
  ADD COLUMN IF NOT EXISTS refund_note TEXT,
  ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;

-- 3. Order Status History table (immutable audit trail with timestamps)
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (
    status IN (
      'order_placed',
      'confirmed',
      'baking_in_progress',
      'packed',
      'out_for_delivery',
      'delivered',
      'cancelled'
    )
  ),
  note TEXT,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order
  ON public.order_status_history(order_id, created_at ASC);

ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers read own order history" ON public.order_status_history;
CREATE POLICY "Customers read own order history"
  ON public.order_status_history FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_status_history.order_id AND o.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins manage order history" ON public.order_status_history;
CREATE POLICY "Admins manage order history"
  ON public.order_status_history FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Backfill initial status history for any pre-existing orders
INSERT INTO public.order_status_history (order_id, status, note, created_at)
SELECT o.id, o.status, 'Initial recorded status', o.created_at
FROM public.orders o
WHERE NOT EXISTS (
  SELECT 1 FROM public.order_status_history h WHERE h.order_id = o.id
);

-- 4. Update orders INSERT RLS policy so customers start at 'order_placed'
DROP POLICY IF EXISTS "Customers create own pending orders" ON public.orders;
CREATE POLICY "Customers create own placed orders"
  ON public.orders FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status = 'order_placed');

DROP POLICY IF EXISTS "Customers insert own pending order items" ON public.order_items;
CREATE POLICY "Customers insert own placed order items"
  ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.user_id = auth.uid()
        AND o.status = 'order_placed'
    )
  );

-- 5. Update create_order_atomic to use 'order_placed' and record initial status history
CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_idempotency_key UUID,
  p_fulfillment_type TEXT,
  p_customer_name TEXT,
  p_mobile TEXT,
  p_whatsapp TEXT,
  p_email TEXT,
  p_door_number TEXT DEFAULT NULL,
  p_street_name TEXT DEFAULT NULL,
  p_area TEXT DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_state TEXT DEFAULT NULL,
  p_postal_code TEXT DEFAULT NULL,
  p_landmark TEXT DEFAULT NULL,
  p_preferred_date DATE DEFAULT NULL,
  p_time_slot TEXT DEFAULT NULL,
  p_special_instructions TEXT DEFAULT NULL,
  p_coupon_code TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'offline_test'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_existing_order RECORD;
  v_settings RECORD;
  v_cart_row RECORD;
  v_total_units INTEGER := 0;
  v_booked_units INTEGER := 0;
  v_subtotal NUMERIC(10, 2) := 0;
  v_delivery_fee NUMERIC(10, 2) := 0;
  v_free_delivery BOOLEAN := FALSE;
  v_auto_discount NUMERIC(10, 2) := 0;
  v_coupon_discount NUMERIC(10, 2) := 0;
  v_final_discount NUMERIC(10, 2) := 0;
  v_final_total NUMERIC(10, 2) := 0;
  v_zone RECORD;
  v_zone_id UUID := NULL;
  v_address_id UUID := NULL;
  v_coupon RECORD;
  v_coupon_id UUID := NULL;
  v_offer RECORD;
  v_eligible_subtotal NUMERIC(10, 2) := 0;
  v_candidate_discount NUMERIC(10, 2) := 0;
  v_clean_code TEXT := NULLIF(UPPER(TRIM(COALESCE(p_coupon_code, ''))), '');
  v_clean_pin TEXT := NULLIF(TRIM(COALESCE(p_postal_code, '')), '');
  v_order_number TEXT;
  v_order_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order.';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Missing order idempotency key.';
  END IF;

  SELECT id, order_number, status, total_amount, subtotal, discount_amount, delivery_fee,
         fulfillment_type, preferred_delivery_date, delivery_time_slot, payment_method, created_at
  INTO v_existing_order
  FROM public.orders
  WHERE user_id = v_user_id AND idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'already_created', TRUE,
      'order_id', v_existing_order.id,
      'order_number', v_existing_order.order_number,
      'status', v_existing_order.status,
      'subtotal', v_existing_order.subtotal,
      'discount_amount', v_existing_order.discount_amount,
      'delivery_fee', v_existing_order.delivery_fee,
      'total_amount', v_existing_order.total_amount,
      'fulfillment_type', v_existing_order.fulfillment_type,
      'preferred_date', v_existing_order.preferred_delivery_date,
      'time_slot', v_existing_order.delivery_time_slot,
      'payment_method', v_existing_order.payment_method,
      'created_at', v_existing_order.created_at
    );
  END IF;

  SELECT * INTO v_settings FROM public.store_settings WHERE id = 1;
  IF NOT FOUND OR NOT v_settings.accepting_orders THEN
    RAISE EXCEPTION 'The Sweet Fix is temporarily not accepting new orders.';
  END IF;

  IF p_fulfillment_type NOT IN ('delivery', 'pickup') THEN
    RAISE EXCEPTION 'Invalid fulfillment type.';
  END IF;
  IF p_fulfillment_type = 'delivery' AND NOT v_settings.delivery_enabled THEN
    RAISE EXCEPTION 'Delivery is currently disabled by the bakery. Please choose self-pickup.';
  END IF;
  IF p_fulfillment_type = 'pickup' AND NOT v_settings.pickup_enabled THEN
    RAISE EXCEPTION 'Self-pickup is currently disabled by the bakery. Please choose delivery.';
  END IF;
  IF p_payment_method = 'offline_test' AND NOT v_settings.offline_payment_enabled THEN
    RAISE EXCEPTION 'Offline test payment is currently disabled by the administrator.';
  END IF;

  IF p_preferred_date IS NULL THEN
    RAISE EXCEPTION 'Preferred delivery/pickup date is required.';
  END IF;
  IF p_preferred_date < (CURRENT_DATE + v_settings.preorder_lead_days) THEN
    RAISE EXCEPTION 'Please select a date at least % day(s) in advance for fresh baking.', v_settings.preorder_lead_days;
  END IF;
  IF p_preferred_date > (CURRENT_DATE + v_settings.max_preorder_days) THEN
    RAISE EXCEPTION 'Pre-orders are open up to % days in advance.', v_settings.max_preorder_days;
  END IF;
  IF p_time_slot IS NULL OR NOT (p_time_slot = ANY(v_settings.available_time_slots)) THEN
    RAISE EXCEPTION 'Selected time slot is not available.';
  END IF;

  IF NULLIF(TRIM(COALESCE(p_customer_name, '')), '') IS NULL
     OR NULLIF(TRIM(COALESCE(p_mobile, '')), '') IS NULL
     OR NULLIF(TRIM(COALESCE(p_whatsapp, '')), '') IS NULL
     OR NULLIF(TRIM(COALESCE(p_email, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Full name, mobile number, WhatsApp number, and email are required.';
  END IF;

  FOR v_cart_row IN
    SELECT ci.id AS cart_id, ci.quantity, p.id AS product_id, p.name, p.offer_price,
           p.stock_quantity, p.is_available, p.is_active, p.is_archived
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    WHERE ci.user_id = v_user_id
    FOR UPDATE OF p
  LOOP
    IF NOT v_cart_row.is_active OR v_cart_row.is_archived OR NOT v_cart_row.is_available THEN
      RAISE EXCEPTION 'Product "%" is no longer available.', v_cart_row.name;
    END IF;
    IF v_cart_row.stock_quantity < v_cart_row.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for "%". Only % remaining.', v_cart_row.name, v_cart_row.stock_quantity;
    END IF;

    v_total_units := v_total_units + v_cart_row.quantity;
    v_subtotal := v_subtotal + (v_cart_row.offer_price * v_cart_row.quantity);
  END LOOP;

  IF v_total_units <= 0 OR v_subtotal <= 0 THEN
    RAISE EXCEPTION 'Your shopping cart is empty.';
  END IF;

  SELECT COALESCE(SUM(oi.quantity), 0)
  INTO v_booked_units
  FROM public.orders o
  JOIN public.order_items oi ON oi.order_id = o.id
  WHERE o.preferred_delivery_date = p_preferred_date
    AND o.status <> 'cancelled';

  IF (v_booked_units + v_total_units) > v_settings.daily_baking_capacity THEN
    RAISE EXCEPTION 'Daily baking capacity (% units) exceeded for %. Only % unit(s) remaining.',
      v_settings.daily_baking_capacity,
      p_preferred_date,
      GREATEST(0, v_settings.daily_baking_capacity - v_booked_units);
  END IF;

  IF p_fulfillment_type = 'delivery' THEN
    IF NULLIF(TRIM(COALESCE(p_door_number, '')), '') IS NULL
       OR NULLIF(TRIM(COALESCE(p_street_name, '')), '') IS NULL
       OR NULLIF(TRIM(COALESCE(p_area, '')), '') IS NULL
       OR NULLIF(TRIM(COALESCE(p_city, '')), '') IS NULL
       OR NULLIF(TRIM(COALESCE(p_state, '')), '') IS NULL
       OR v_clean_pin IS NULL THEN
      RAISE EXCEPTION 'Complete delivery address and PIN code are required.';
    END IF;

    SELECT *
    INTO v_zone
    FROM public.delivery_zones
    WHERE is_active = TRUE
      AND (v_clean_pin = ANY(postal_codes) OR COALESCE(array_length(postal_codes, 1), 0) = 0)
    ORDER BY (v_clean_pin = ANY(postal_codes)) DESC, delivery_fee ASC
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Sorry, delivery is not currently available for PIN code %.', v_clean_pin;
    END IF;

    IF v_subtotal < v_zone.min_order_amount THEN
      RAISE EXCEPTION 'Minimum order amount for % is ₹%.', v_zone.name, ROUND(v_zone.min_order_amount);
    END IF;

    v_zone_id := v_zone.id;
    v_delivery_fee := v_zone.delivery_fee;

    INSERT INTO public.addresses (
      user_id, label, recipient_name, phone, line1, line2, city, state, postal_code, delivery_zone_id
    )
    VALUES (
      v_user_id,
      'Checkout Delivery',
      TRIM(p_customer_name),
      TRIM(p_mobile),
      CONCAT_WS(', ', TRIM(p_door_number), TRIM(p_street_name)),
      CONCAT_WS(' · ', NULLIF(TRIM(COALESCE(p_area, '')), ''), NULLIF(TRIM(COALESCE(p_landmark, '')), '')),
      TRIM(p_city),
      TRIM(p_state),
      v_clean_pin,
      v_zone_id
    )
    RETURNING id INTO v_address_id;
  ELSE
    v_delivery_fee := 0;
    v_free_delivery := TRUE;
  END IF;

  FOR v_offer IN
    SELECT *
    FROM public.offers
    WHERE is_active = TRUE
      AND (code IS NULL OR TRIM(code) = '')
      AND (starts_at IS NULL OR starts_at <= NOW())
      AND (ends_at IS NULL OR ends_at > NOW())
      AND (usage_limit IS NULL OR used_count < usage_limit)
      AND v_subtotal >= min_order_amount
  LOOP
    IF COALESCE(array_length(v_offer.eligible_product_ids, 1), 0) = 0 THEN
      v_eligible_subtotal := v_subtotal;
    ELSE
      SELECT COALESCE(SUM(p.offer_price * ci.quantity), 0)
      INTO v_eligible_subtotal
      FROM public.cart_items ci
      JOIN public.products p ON p.id = ci.product_id
      WHERE ci.user_id = v_user_id
        AND p.id = ANY(v_offer.eligible_product_ids);
    END IF;

    IF v_eligible_subtotal > 0 THEN
      IF v_offer.free_delivery OR v_offer.discount_type = 'free_delivery' THEN
        v_free_delivery := TRUE;
      END IF;

      v_candidate_discount := 0;
      IF v_offer.discount_type = 'percentage' AND v_offer.discount_value > 0 THEN
        v_candidate_discount := ROUND(v_eligible_subtotal * (LEAST(v_offer.discount_value, 100) / 100.0), 2);
        IF v_offer.max_discount_amount IS NOT NULL THEN
          v_candidate_discount := LEAST(v_candidate_discount, v_offer.max_discount_amount);
        END IF;
      ELSIF v_offer.discount_type = 'fixed' AND v_offer.discount_value > 0 THEN
        v_candidate_discount := LEAST(v_offer.discount_value, v_eligible_subtotal);
      END IF;

      IF v_candidate_discount > v_auto_discount THEN
        v_auto_discount := v_candidate_discount;
      END IF;
    END IF;
  END LOOP;

  IF v_clean_code IS NOT NULL THEN
    SELECT *
    INTO v_coupon
    FROM public.coupons
    WHERE UPPER(TRIM(code)) = v_clean_code
    FOR UPDATE;

    IF NOT FOUND OR NOT v_coupon.is_active THEN
      RAISE EXCEPTION 'Coupon % is invalid or inactive.', v_clean_code;
    END IF;
    IF v_coupon.valid_from IS NOT NULL AND v_coupon.valid_from > NOW() THEN
      RAISE EXCEPTION 'Coupon % is not active yet.', v_clean_code;
    END IF;
    IF v_coupon.valid_until IS NOT NULL AND v_coupon.valid_until <= NOW() THEN
      RAISE EXCEPTION 'Coupon % has expired.', v_clean_code;
    END IF;
    IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
      RAISE EXCEPTION 'Coupon % has reached its usage limit.', v_clean_code;
    END IF;
    IF v_subtotal < v_coupon.min_order_amount THEN
      RAISE EXCEPTION 'Minimum order of ₹% required for coupon %.', ROUND(v_coupon.min_order_amount), v_clean_code;
    END IF;

    IF COALESCE(array_length(v_coupon.eligible_product_ids, 1), 0) = 0 THEN
      v_eligible_subtotal := v_subtotal;
    ELSE
      SELECT COALESCE(SUM(p.offer_price * ci.quantity), 0)
      INTO v_eligible_subtotal
      FROM public.cart_items ci
      JOIN public.products p ON p.id = ci.product_id
      WHERE ci.user_id = v_user_id
        AND p.id = ANY(v_coupon.eligible_product_ids);
      IF v_eligible_subtotal <= 0 THEN
        RAISE EXCEPTION 'None of the items in your cart are eligible for coupon %.', v_clean_code;
      END IF;
    END IF;

    IF v_coupon.free_delivery OR v_coupon.discount_type = 'free_delivery' THEN
      v_free_delivery := TRUE;
    END IF;

    IF v_coupon.discount_type = 'percentage' AND v_coupon.discount_value > 0 THEN
      v_coupon_discount := ROUND(v_eligible_subtotal * (LEAST(v_coupon.discount_value, 100) / 100.0), 2);
      IF v_coupon.max_discount_amount IS NOT NULL THEN
        v_coupon_discount := LEAST(v_coupon_discount, v_coupon.max_discount_amount);
      END IF;
    ELSIF v_coupon.discount_type = 'fixed' AND v_coupon.discount_value > 0 THEN
      v_coupon_discount := LEAST(v_coupon.discount_value, v_eligible_subtotal);
    END IF;

    v_coupon_id := v_coupon.id;
  END IF;

  IF v_free_delivery THEN
    v_delivery_fee := 0;
  END IF;

  v_final_discount := LEAST(v_subtotal, GREATEST(v_auto_discount, v_coupon_discount));
  v_final_total := GREATEST(0, v_subtotal - v_final_discount) + v_delivery_fee;

  v_order_number := 'SF-' || nextval('public.order_number_seq')::TEXT;

  INSERT INTO public.orders (
    order_number,
    user_id,
    address_id,
    delivery_zone_id,
    coupon_id,
    idempotency_key,
    fulfillment_type,
    customer_name,
    customer_email,
    customer_phone,
    whatsapp_number,
    door_number,
    street_name,
    area,
    city,
    state,
    postal_code,
    landmark,
    preferred_delivery_date,
    delivery_time_slot,
    payment_method,
    status,
    subtotal,
    discount_amount,
    delivery_fee,
    total_amount,
    customer_note
  )
  VALUES (
    v_order_number,
    v_user_id,
    v_address_id,
    v_zone_id,
    v_coupon_id,
    p_idempotency_key,
    p_fulfillment_type,
    TRIM(p_customer_name),
    TRIM(p_email),
    TRIM(p_mobile),
    TRIM(p_whatsapp),
    NULLIF(TRIM(COALESCE(p_door_number, '')), ''),
    NULLIF(TRIM(COALESCE(p_street_name, '')), ''),
    NULLIF(TRIM(COALESCE(p_area, '')), ''),
    NULLIF(TRIM(COALESCE(p_city, '')), ''),
    NULLIF(TRIM(COALESCE(p_state, '')), ''),
    v_clean_pin,
    NULLIF(TRIM(COALESCE(p_landmark, '')), ''),
    p_preferred_date,
    p_time_slot,
    p_payment_method,
    'order_placed',
    v_subtotal,
    v_final_discount,
    v_delivery_fee,
    v_final_total,
    NULLIF(TRIM(COALESCE(p_special_instructions, '')), '')
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
  SELECT
    v_order_id,
    p.id,
    p.name,
    p.offer_price,
    ci.quantity,
    p.offer_price * ci.quantity
  FROM public.cart_items ci
  JOIN public.products p ON p.id = ci.product_id
  WHERE ci.user_id = v_user_id;

  UPDATE public.products p
  SET
    stock_quantity = p.stock_quantity - ci.quantity,
    is_available = CASE WHEN (p.stock_quantity - ci.quantity) > 0 THEN p.is_available ELSE FALSE END
  FROM public.cart_items ci
  WHERE ci.user_id = v_user_id
    AND ci.product_id = p.id;

  IF v_coupon_id IS NOT NULL THEN
    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE id = v_coupon_id;
  END IF;

  INSERT INTO public.payments (order_id, user_id, provider, amount, currency, status)
  VALUES (v_order_id, v_user_id, p_payment_method, v_final_total, 'INR', 'pending');

  INSERT INTO public.order_status_history (order_id, status, note, changed_by)
  VALUES (
    v_order_id,
    'order_placed',
    FORMAT('Pre-order placed for %s (%s).', p_preferred_date, p_time_slot),
    v_user_id
  );

  INSERT INTO public.notifications (user_id, title, body, type, action_url)
  VALUES (
    v_user_id,
    FORMAT('Order %s Placed', v_order_number),
    FORMAT('Your %s pre-order for %s (%s) has been placed.', p_fulfillment_type, p_preferred_date, p_time_slot),
    'order',
    FORMAT('/orders/%s', v_order_number)
  );

  DELETE FROM public.cart_items WHERE user_id = v_user_id;

  RETURN jsonb_build_object(
    'already_created', FALSE,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'status', 'order_placed',
    'subtotal', v_subtotal,
    'discount_amount', v_final_discount,
    'delivery_fee', v_delivery_fee,
    'total_amount', v_final_total,
    'fulfillment_type', p_fulfillment_type,
    'preferred_date', p_preferred_date,
    'time_slot', p_time_slot,
    'payment_method', p_payment_method,
    'created_at', NOW()
  );
END;
$$;

-- 6. Admin-only Atomic Order Status Update RPC
--    Handles status history logging, stock restoration on cancellation,
--    and payment/refund status updates cleanly inside one transaction.
CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_order_id UUID,
  p_new_status TEXT,
  p_note TEXT DEFAULT NULL,
  p_cancellation_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_order RECORD;
  v_clean_reason TEXT := NULLIF(TRIM(COALESCE(p_cancellation_reason, '')), '');
  v_clean_note TEXT := NULLIF(TRIM(COALESCE(p_note, '')), '');
  v_payment RECORD;
BEGIN
  IF v_admin_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only authorised administrators may update order statuses.';
  END IF;

  IF p_new_status NOT IN (
    'order_placed',
    'confirmed',
    'baking_in_progress',
    'packed',
    'out_for_delivery',
    'delivered',
    'cancelled'
  ) THEN
    RAISE EXCEPTION 'Invalid order status: %', p_new_status;
  END IF;

  SELECT *
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF p_new_status = 'cancelled' AND v_clean_reason IS NULL THEN
    RAISE EXCEPTION 'A cancellation reason is required when rejecting or cancelling an order.';
  END IF;

  -- Prevent duplicate stock restoration if already cancelled
  IF v_order.status = 'cancelled' AND p_new_status = 'cancelled' THEN
    RETURN jsonb_build_object('order_id', v_order.id, 'status', v_order.status);
  END IF;

  -- Restore stock & process refund when transitioning into 'cancelled'
  IF p_new_status = 'cancelled' AND v_order.status <> 'cancelled' THEN
    UPDATE public.products p
    SET
      stock_quantity = p.stock_quantity + oi.quantity,
      is_available = TRUE
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id
      AND oi.product_id = p.id;

    -- Restore coupon usage count if a coupon was redeemed
    IF v_order.coupon_id IS NOT NULL THEN
      UPDATE public.coupons
      SET used_count = GREATEST(0, used_count - 1)
      WHERE id = v_order.coupon_id;
    END IF;

    -- Update payment & refund tracking
    SELECT * INTO v_payment
    FROM public.payments
    WHERE order_id = v_order.id
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
      IF v_payment.status IN ('captured', 'authorized') THEN
        UPDATE public.payments
        SET
          status = 'refunded',
          refund_amount = v_payment.amount,
          refund_status = 'processed',
          refund_note = FORMAT('Refunded on cancellation: %s', v_clean_reason),
          refunded_at = NOW()
        WHERE id = v_payment.id;
      ELSE
        UPDATE public.payments
        SET
          status = 'failed',
          refund_status = 'none',
          refund_note = FORMAT('Cancelled prior to payment capture: %s', v_clean_reason)
        WHERE id = v_payment.id;
      END IF;
    END IF;

    UPDATE public.orders
    SET
      status = 'cancelled',
      cancellation_reason = v_clean_reason,
      cancelled_at = NOW(),
      cancelled_by = v_admin_id
    WHERE id = v_order.id;

    INSERT INTO public.order_status_history (order_id, status, note, changed_by)
    VALUES (
      v_order.id,
      'cancelled',
      CONCAT_WS(' — ', 'Order cancelled', v_clean_reason, v_clean_note),
      v_admin_id
    );
  ELSE
    -- If transitioning to delivered, capture offline pending payments automatically
    IF p_new_status = 'delivered' THEN
      UPDATE public.payments
      SET
        status = 'captured',
        paid_at = COALESCE(paid_at, NOW())
      WHERE order_id = v_order.id
        AND status = 'pending';
    END IF;

    UPDATE public.orders
    SET status = p_new_status
    WHERE id = v_order.id;

    INSERT INTO public.order_status_history (order_id, status, note, changed_by)
    VALUES (
      v_order.id,
      p_new_status,
      COALESCE(v_clean_note, FORMAT('Status updated to %s', REPLACE(p_new_status, '_', ' '))),
      v_admin_id
    );
  END IF;

  IF v_order.user_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, body, type, action_url)
    VALUES (
      v_order.user_id,
      FORMAT('Order %s Update', v_order.order_number),
      CASE
        WHEN p_new_status = 'cancelled' THEN FORMAT('Order %s was cancelled: %s', v_order.order_number, v_clean_reason)
        ELSE FORMAT('Order %s is now %s.', v_order.order_number, INITCAP(REPLACE(p_new_status, '_', ' ')))
      END,
      'order',
      FORMAT('/orders/%s', v_order.order_number)
    );
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'status', p_new_status
  );
END;
$$;

-- 7. Enable Supabase Realtime for live order tracking
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'order_status_history'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_status_history;
  END IF;
END;
$$;
