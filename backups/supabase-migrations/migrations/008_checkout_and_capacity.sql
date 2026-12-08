-- ============================================================================
-- The Sweet Fix – Home Bakes
-- Migration 008: Checkout, Daily Baking Capacity, Delivery Zones & Atomic Order RPC
-- ============================================================================

-- 1. Extend store_settings for fulfillment, daily baking capacity & offline test payment
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS delivery_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS pickup_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS offline_payment_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS offline_payment_label TEXT NOT NULL DEFAULT 'Offline Payment (Pay on Delivery / Studio Pickup — Test Mode)',
  ADD COLUMN IF NOT EXISTS daily_baking_capacity INTEGER NOT NULL DEFAULT 30 CHECK (daily_baking_capacity >= 1),
  ADD COLUMN IF NOT EXISTS preorder_lead_days INTEGER NOT NULL DEFAULT 1 CHECK (preorder_lead_days >= 0),
  ADD COLUMN IF NOT EXISTS max_preorder_days INTEGER NOT NULL DEFAULT 14 CHECK (max_preorder_days >= 1),
  ADD COLUMN IF NOT EXISTS available_time_slots TEXT[] NOT NULL DEFAULT ARRAY[
    '10:00 AM – 1:00 PM',
    '1:00 PM – 4:00 PM',
    '4:00 PM – 7:30 PM'
  ];

-- 2. Extend orders table for complete checkout details & idempotency
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS idempotency_key UUID,
  ADD COLUMN IF NOT EXISTS fulfillment_type TEXT NOT NULL DEFAULT 'delivery'
    CHECK (fulfillment_type IN ('delivery', 'pickup')),
  ADD COLUMN IF NOT EXISTS customer_name TEXT,
  ADD COLUMN IF NOT EXISTS customer_email TEXT,
  ADD COLUMN IF NOT EXISTS customer_phone TEXT,
  ADD COLUMN IF NOT EXISTS whatsapp_number TEXT,
  ADD COLUMN IF NOT EXISTS door_number TEXT,
  ADD COLUMN IF NOT EXISTS street_name TEXT,
  ADD COLUMN IF NOT EXISTS area TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS state TEXT,
  ADD COLUMN IF NOT EXISTS postal_code TEXT,
  ADD COLUMN IF NOT EXISTS landmark TEXT,
  ADD COLUMN IF NOT EXISTS preferred_delivery_date DATE,
  ADD COLUMN IF NOT EXISTS delivery_time_slot TEXT,
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'offline_test'
    CHECK (payment_method IN ('offline_test', 'online'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_user_idempotency
  ON public.orders(user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_delivery_date
  ON public.orders(preferred_delivery_date, status);

-- 3. Order number sequence starting at 1001 -> SF-1001, SF-1002, ...
CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START 1001;

-- 4. Public / Customer helper RPC: check remaining daily baking capacity for a date
CREATE OR REPLACE FUNCTION public.get_daily_capacity_status(p_date DATE)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_capacity INTEGER := 30;
  v_booked INTEGER := 0;
BEGIN
  SELECT COALESCE(daily_baking_capacity, 30)
  INTO v_capacity
  FROM public.store_settings
  WHERE id = 1;

  SELECT COALESCE(SUM(oi.quantity), 0)
  INTO v_booked
  FROM public.orders o
  JOIN public.order_items oi ON oi.order_id = o.id
  WHERE o.preferred_delivery_date = p_date
    AND o.status <> 'cancelled';

  RETURN jsonb_build_object(
    'date', p_date,
    'capacity', v_capacity,
    'booked_units', v_booked,
    'remaining_units', GREATEST(0, v_capacity - v_booked),
    'is_full', v_booked >= v_capacity
  );
END;
$$;

-- 5. Update validate_and_price_cart to also support fulfillment_type & PIN code lookup
CREATE OR REPLACE FUNCTION public.validate_and_price_cart(
  p_coupon_code TEXT DEFAULT NULL,
  p_delivery_zone_id UUID DEFAULT NULL,
  p_fulfillment_type TEXT DEFAULT 'delivery',
  p_postal_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_subtotal NUMERIC(10, 2) := 0;
  v_delivery_fee NUMERIC(10, 2) := 0;
  v_free_delivery BOOLEAN := FALSE;
  v_auto_discount NUMERIC(10, 2) := 0;
  v_coupon_discount NUMERIC(10, 2) := 0;
  v_applied_offer_title TEXT := NULL;
  v_applied_coupon_code TEXT := NULL;
  v_coupon RECORD;
  v_offer RECORD;
  v_zone RECORD;
  v_eligible_subtotal NUMERIC(10, 2) := 0;
  v_candidate_discount NUMERIC(10, 2) := 0;
  v_clean_code TEXT := NULLIF(UPPER(TRIM(COALESCE(p_coupon_code, ''))), '');
  v_clean_pin TEXT := NULLIF(TRIM(COALESCE(p_postal_code, '')), '');
  v_final_discount NUMERIC(10, 2) := 0;
  v_final_total NUMERIC(10, 2) := 0;
  v_zone_name TEXT := NULL;
  v_zone_id UUID := NULL;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'valid', FALSE,
      'message', 'Please sign in to validate cart pricing and coupons.'
    );
  END IF;

  -- Compute authoritative subtotal strictly from public.products
  SELECT COALESCE(SUM(p.offer_price * ci.quantity), 0)
  INTO v_subtotal
  FROM public.cart_items ci
  JOIN public.products p ON p.id = ci.product_id
  WHERE ci.user_id = v_user_id
    AND p.is_active = TRUE
    AND p.is_archived = FALSE
    AND p.is_available = TRUE;

  IF v_subtotal <= 0 THEN
    RETURN jsonb_build_object(
      'valid', FALSE,
      'message', 'Your cart is empty or contains unavailable items.',
      'subtotal', 0,
      'discount_amount', 0,
      'delivery_fee', 0,
      'free_delivery', FALSE,
      'final_total', 0
    );
  END IF;

  -- Resolve delivery zone & fee when delivery is selected
  IF p_fulfillment_type = 'pickup' THEN
    v_delivery_fee := 0;
    v_free_delivery := TRUE;
  ELSE
    IF p_delivery_zone_id IS NOT NULL THEN
      SELECT id, name, delivery_fee, min_order_amount
      INTO v_zone
      FROM public.delivery_zones
      WHERE id = p_delivery_zone_id AND is_active = TRUE;
    ELSIF v_clean_pin IS NOT NULL THEN
      SELECT id, name, delivery_fee, min_order_amount
      INTO v_zone
      FROM public.delivery_zones
      WHERE is_active = TRUE
        AND (v_clean_pin = ANY(postal_codes) OR COALESCE(array_length(postal_codes, 1), 0) = 0)
      ORDER BY (v_clean_pin = ANY(postal_codes)) DESC, delivery_fee ASC
      LIMIT 1;
    ELSE
      SELECT id, name, delivery_fee, min_order_amount
      INTO v_zone
      FROM public.delivery_zones
      WHERE is_active = TRUE
      ORDER BY delivery_fee ASC
      LIMIT 1;
    END IF;

    IF v_zone.id IS NOT NULL THEN
      v_zone_id := v_zone.id;
      v_zone_name := v_zone.name;
      v_delivery_fee := COALESCE(v_zone.delivery_fee, 0);
    END IF;
  END IF;

  -- Evaluate best active automatic offer (where code IS NULL)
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
        AND p.id = ANY(v_offer.eligible_product_ids)
        AND p.is_active = TRUE
        AND p.is_archived = FALSE;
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
        v_applied_offer_title := v_offer.title;
      ELSIF v_applied_offer_title IS NULL AND (v_offer.free_delivery OR v_offer.discount_type = 'free_delivery') THEN
        v_applied_offer_title := v_offer.title;
      END IF;
    END IF;
  END LOOP;

  -- Evaluate coupon code if provided
  IF v_clean_code IS NOT NULL THEN
    SELECT *
    INTO v_coupon
    FROM public.coupons
    WHERE UPPER(TRIM(code)) = v_clean_code;

    IF NOT FOUND THEN
      RETURN jsonb_build_object(
        'valid', FALSE,
        'message', 'Invalid coupon code.',
        'subtotal', v_subtotal,
        'discount_amount', v_auto_discount,
        'delivery_fee', CASE WHEN v_free_delivery THEN 0 ELSE v_delivery_fee END,
        'free_delivery', v_free_delivery,
        'final_total', GREATEST(0, v_subtotal - v_auto_discount) + CASE WHEN v_free_delivery THEN 0 ELSE v_delivery_fee END,
        'applied_offer_title', v_applied_offer_title,
        'delivery_zone_id', v_zone_id,
        'delivery_zone_name', v_zone_name
      );
    END IF;

    IF NOT v_coupon.is_active THEN
      RETURN jsonb_build_object('valid', FALSE, 'message', 'This coupon is currently inactive.');
    END IF;

    IF v_coupon.valid_from IS NOT NULL AND v_coupon.valid_from > NOW() THEN
      RETURN jsonb_build_object('valid', FALSE, 'message', 'This coupon is not active yet.');
    END IF;

    IF v_coupon.valid_until IS NOT NULL AND v_coupon.valid_until <= NOW() THEN
      RETURN jsonb_build_object('valid', FALSE, 'message', 'This coupon has expired.');
    END IF;

    IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
      RETURN jsonb_build_object('valid', FALSE, 'message', 'This coupon has reached its usage limit.');
    END IF;

    IF v_subtotal < v_coupon.min_order_amount THEN
      RETURN jsonb_build_object(
        'valid', FALSE,
        'message', FORMAT('Minimum order of ₹%s required for coupon %s.', ROUND(v_coupon.min_order_amount), v_coupon.code)
      );
    END IF;

    IF COALESCE(array_length(v_coupon.eligible_product_ids, 1), 0) = 0 THEN
      v_eligible_subtotal := v_subtotal;
    ELSE
      SELECT COALESCE(SUM(p.offer_price * ci.quantity), 0)
      INTO v_eligible_subtotal
      FROM public.cart_items ci
      JOIN public.products p ON p.id = ci.product_id
      WHERE ci.user_id = v_user_id
        AND p.id = ANY(v_coupon.eligible_product_ids)
        AND p.is_active = TRUE
        AND p.is_archived = FALSE;

      IF v_eligible_subtotal <= 0 THEN
        RETURN jsonb_build_object(
          'valid', FALSE,
          'message', 'None of the items in your bag are eligible for this coupon.'
        );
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

    v_applied_coupon_code := v_coupon.code;
  END IF;

  IF v_free_delivery THEN
    v_delivery_fee := 0;
  END IF;

  v_final_discount := LEAST(v_subtotal, GREATEST(v_auto_discount, v_coupon_discount));
  v_final_total := GREATEST(0, v_subtotal - v_final_discount) + v_delivery_fee;

  RETURN jsonb_build_object(
    'valid', TRUE,
    'message', CASE
      WHEN v_applied_coupon_code IS NOT NULL THEN FORMAT('Coupon %s applied!', v_applied_coupon_code)
      WHEN v_applied_offer_title IS NOT NULL THEN FORMAT('Active offer applied: %s', v_applied_offer_title)
      ELSE 'Pricing verified.'
    END,
    'subtotal', v_subtotal,
    'discount_amount', v_final_discount,
    'delivery_fee', v_delivery_fee,
    'free_delivery', v_free_delivery,
    'final_total', v_final_total,
    'applied_coupon_code', v_applied_coupon_code,
    'applied_offer_title', v_applied_offer_title,
    'delivery_zone_id', v_zone_id,
    'delivery_zone_name', v_zone_name
  );
END;
$$;

-- 6. Atomic Order Creation RPC
--    Validates store settings, fulfillment mode, daily baking capacity, delivery zone,
--    product availability & stock (FOR UPDATE), prices & coupons, then inserts order,
--    order_items, address, payment, notification, decrements stock, and clears cart.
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

  -- Idempotency check to prevent duplicate orders from repeated clicks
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

  -- Load & validate store settings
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

  -- Validate pre-order date & time slot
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

  -- Validate required customer contact fields
  IF NULLIF(TRIM(COALESCE(p_customer_name, '')), '') IS NULL
     OR NULLIF(TRIM(COALESCE(p_mobile, '')), '') IS NULL
     OR NULLIF(TRIM(COALESCE(p_whatsapp, '')), '') IS NULL
     OR NULLIF(TRIM(COALESCE(p_email, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Full name, mobile number, WhatsApp number, and email are required.';
  END IF;

  -- Lock cart & product rows FOR UPDATE to prevent race-condition overselling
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

  -- Check daily baking capacity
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

  -- Validate delivery address & delivery zone
  IF p_fulfillment_type = 'delivery' THEN
    IF NULLIF(TRIM(COALESCE(p_door_number, '')), '') IS NULL
       OR NULLIF(TRIM(COALESCE(p_street_name, '')), '') IS NULL
       OR NULLIF(TRIM(COALESCE(p_area, '')), '') IS NULL
       OR NULLIF(TRIM(COALESCE(p_city, '')), '') IS NULL
       OR NULLIF(TRIM(COALESCE(p_state, '')), '') IS NULL
       OR v_clean_pin IS NULL THEN
      RAISE EXCEPTION 'Complete delivery address and PIN code are required.';
    END IF;

    -- Match PIN code to an active delivery zone (prefer exact PIN match; fall back to open zone with empty postal_codes)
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

  -- Evaluate automatic active offers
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

  -- Validate coupon code if provided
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

  -- Generate unique order number SF-1001+
  v_order_number := 'SF-' || nextval('public.order_number_seq')::TEXT;

  -- Insert order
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
    'pending',
    v_subtotal,
    v_final_discount,
    v_delivery_fee,
    v_final_total,
    NULLIF(TRIM(COALESCE(p_special_instructions, '')), '')
  )
  RETURNING id INTO v_order_id;

  -- Insert order items & decrement product stock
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

  -- Increment coupon usage count if applied
  IF v_coupon_id IS NOT NULL THEN
    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE id = v_coupon_id;
  END IF;

  -- Insert offline/pending payment record
  INSERT INTO public.payments (order_id, user_id, provider, amount, currency, status)
  VALUES (v_order_id, v_user_id, p_payment_method, v_final_total, 'INR', 'pending');

  -- Insert customer notification
  INSERT INTO public.notifications (user_id, title, body, type, action_url)
  VALUES (
    v_user_id,
    FORMAT('Order %s Received', v_order_number),
    FORMAT('Your %s pre-order for %s (%s) has been received.', p_fulfillment_type, p_preferred_date, p_time_slot),
    'order',
    FORMAT('/order-confirmation/%s', v_order_number)
  );

  -- Clear user's cart
  DELETE FROM public.cart_items WHERE user_id = v_user_id;

  RETURN jsonb_build_object(
    'already_created', FALSE,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'status', 'pending',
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
