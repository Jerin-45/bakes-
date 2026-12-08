-- ============================================================================
-- The Sweet Fix – Home Bakes
-- Migration 007: Complete Offers & Coupons Schema, Expiry RLS & Backend Pricing RPC
-- ============================================================================

-- 1. Extend offers table for festival/opening/product-specific/min-order/free-delivery/usage limits
ALTER TABLE public.offers
  DROP CONSTRAINT IF EXISTS offers_discount_type_check;

ALTER TABLE public.offers
  ADD COLUMN IF NOT EXISTS offer_kind TEXT NOT NULL DEFAULT 'opening'
    CHECK (offer_kind IN ('opening', 'festival', 'product_discount', 'min_order', 'free_delivery', 'general')),
  ADD COLUMN IF NOT EXISTS min_order_amount NUMERIC(10, 2) NOT NULL DEFAULT 0
    CHECK (min_order_amount >= 0),
  ADD COLUMN IF NOT EXISTS max_discount_amount NUMERIC(10, 2)
    CHECK (max_discount_amount IS NULL OR max_discount_amount >= 0),
  ADD COLUMN IF NOT EXISTS usage_limit INTEGER
    CHECK (usage_limit IS NULL OR usage_limit > 0),
  ADD COLUMN IF NOT EXISTS used_count INTEGER NOT NULL DEFAULT 0
    CHECK (used_count >= 0),
  ADD COLUMN IF NOT EXISTS eligible_product_ids UUID[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS free_delivery BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.offers
  ADD CONSTRAINT offers_discount_type_check
  CHECK (discount_type IN ('percentage', 'fixed', 'free_delivery', 'perk'));

-- 2. Extend coupons table for festival/opening/free-delivery & eligible_product_ids
ALTER TABLE public.coupons
  DROP CONSTRAINT IF EXISTS coupons_discount_type_check,
  DROP CONSTRAINT IF EXISTS coupons_discount_value_check;

ALTER TABLE public.coupons
  ADD COLUMN IF NOT EXISTS offer_kind TEXT NOT NULL DEFAULT 'coupon'
    CHECK (offer_kind IN ('coupon', 'opening', 'festival', 'product_discount', 'min_order', 'free_delivery')),
  ADD COLUMN IF NOT EXISTS eligible_product_ids UUID[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS free_delivery BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.coupons
  ADD CONSTRAINT coupons_discount_type_check
  CHECK (discount_type IN ('percentage', 'fixed', 'free_delivery'));

ALTER TABLE public.coupons
  ADD CONSTRAINT coupons_discount_value_check
  CHECK (discount_value >= 0);

-- 3. Update RLS SELECT policies so expired, scheduled-future, or exhausted offers/coupons
--    are automatically hidden from non-admin visitors.
DROP POLICY IF EXISTS "Public read active offers" ON public.offers;
CREATE POLICY "Public read active offers"
  ON public.offers FOR SELECT
  USING (
    public.is_admin()
    OR (
      is_active = TRUE
      AND (starts_at IS NULL OR starts_at <= NOW())
      AND (ends_at IS NULL OR ends_at > NOW())
      AND (usage_limit IS NULL OR used_count < usage_limit)
    )
  );

DROP POLICY IF EXISTS "Authenticated users read active coupons" ON public.coupons;
CREATE POLICY "Authenticated users read active coupons"
  ON public.coupons FOR SELECT
  USING (
    public.is_admin()
    OR (
      auth.uid() IS NOT NULL
      AND is_active = TRUE
      AND (valid_from IS NULL OR valid_from <= NOW())
      AND (valid_until IS NULL OR valid_until > NOW())
      AND (usage_limit IS NULL OR used_count < usage_limit)
    )
  );

-- 4. Secure Backend Price & Coupon Validation RPC
--    Calculates cart totals strictly from database product prices and active rules,
--    preventing client-side price manipulation, expired coupons, or invalid discounts.
CREATE OR REPLACE FUNCTION public.validate_and_price_cart(
  p_coupon_code TEXT DEFAULT NULL,
  p_delivery_zone_id UUID DEFAULT NULL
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
  v_eligible_subtotal NUMERIC(10, 2) := 0;
  v_candidate_discount NUMERIC(10, 2) := 0;
  v_clean_code TEXT := NULLIF(UPPER(TRIM(COALESCE(p_coupon_code, ''))), '');
  v_final_discount NUMERIC(10, 2) := 0;
  v_final_total NUMERIC(10, 2) := 0;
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

  -- Lookup delivery zone fee if specified
  IF p_delivery_zone_id IS NOT NULL THEN
    SELECT COALESCE(delivery_fee, 0)
    INTO v_delivery_fee
    FROM public.delivery_zones
    WHERE id = p_delivery_zone_id AND is_active = TRUE;
    v_delivery_fee := COALESCE(v_delivery_fee, 0);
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
        'applied_offer_title', v_applied_offer_title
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

  -- Prevent stacking invalid discounts beyond subtotal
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
    'applied_offer_title', v_applied_offer_title
  );
END;
$$;
