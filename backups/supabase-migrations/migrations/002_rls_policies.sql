-- ============================================================================
-- The Sweet Fix – Home Bakes
-- Migration 002: Row Level Security (RLS) & Role Escalation Prevention
-- ============================================================================

-- SECURITY DEFINER helper prevents recursive RLS checks on user_roles
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Defense-in-depth trigger: blocks any non-admin client from setting role = 'admin'
CREATE OR REPLACE FUNCTION public.prevent_self_admin_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow postgres/service_role (auth.uid() IS NULL) and verified admins
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    IF NEW.role <> 'customer' THEN
      RAISE EXCEPTION 'Only authorised admins may assign admin roles.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_self_admin_escalation ON public.user_roles;
CREATE TRIGGER trg_prevent_self_admin_escalation
  BEFORE INSERT OR UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_self_admin_escalation();

-- Enable RLS on all 17 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- profiles: Users read/update own profile; admins read all
-- ----------------------------------------------------------------------------
CREATE POLICY "Users read own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- user_roles: Users read own role; ONLY admins can insert/update/delete roles
-- ----------------------------------------------------------------------------
CREATE POLICY "Users read own role"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Admins insert user roles"
  ON public.user_roles FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins update user roles"
  ON public.user_roles FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete user roles"
  ON public.user_roles FOR DELETE
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- categories: Active categories publicly readable; admins manage all
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read active categories"
  ON public.categories FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admins manage categories"
  ON public.categories FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- products: Active products publicly readable; admins manage all
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read active products"
  ON public.products FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admins manage products"
  ON public.products FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- product_images: Images for active products publicly readable; admins manage
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read active product images"
  ON public.product_images FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id AND p.is_active = TRUE
    )
  );

CREATE POLICY "Admins manage product images"
  ON public.product_images FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- offers: Active offers publicly readable; admins manage all
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read active offers"
  ON public.offers FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admins manage offers"
  ON public.offers FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- coupons: Authenticated users read active coupons; admins manage all
-- ----------------------------------------------------------------------------
CREATE POLICY "Authenticated users read active coupons"
  ON public.coupons FOR SELECT
  USING ((auth.uid() IS NOT NULL AND is_active = TRUE) OR public.is_admin());

CREATE POLICY "Admins manage coupons"
  ON public.coupons FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- cart_items: Customers access only their own cart rows
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers manage own cart items"
  ON public.cart_items FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- delivery_zones: Active zones publicly readable; admins manage all
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read active delivery zones"
  ON public.delivery_zones FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admins manage delivery zones"
  ON public.delivery_zones FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- addresses: Customers manage only their own addresses; admins read for fulfillment
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers manage own addresses"
  ON public.addresses FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins read customer addresses"
  ON public.addresses FOR SELECT
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- orders: Customers read own orders & create pending orders; admins manage all
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers read own orders"
  ON public.orders FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Customers create own pending orders"
  ON public.orders FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "Admins update and delete orders"
  ON public.orders FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete orders"
  ON public.orders FOR DELETE
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- order_items: Customers read own order items & insert for own pending orders
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers read own order items"
  ON public.order_items FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id AND o.user_id = auth.uid()
    )
  );

CREATE POLICY "Customers insert own pending order items"
  ON public.order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND o.user_id = auth.uid()
        AND o.status = 'pending'
    )
  );

CREATE POLICY "Admins manage order items"
  ON public.order_items FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete order items"
  ON public.order_items FOR DELETE
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- payments: Customers read own payments; only admins modify payments
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers read own payments"
  ON public.payments FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Admins manage payments"
  ON public.payments FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- expenses: Strictly admins only (business reports & financial records)
-- ----------------------------------------------------------------------------
CREATE POLICY "Admins manage expenses"
  ON public.expenses FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- reviews: Approved reviews public; customers write unapproved reviews; admins approve
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read approved reviews"
  ON public.reviews FOR SELECT
  USING (is_approved = TRUE OR auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Customers submit unapproved reviews"
  ON public.reviews FOR INSERT
  WITH CHECK (auth.uid() = user_id AND is_approved = FALSE);

CREATE POLICY "Customers update own unapproved reviews"
  ON public.reviews FOR UPDATE
  USING (auth.uid() = user_id AND is_approved = FALSE)
  WITH CHECK (auth.uid() = user_id AND is_approved = FALSE);

CREATE POLICY "Admins manage all reviews"
  ON public.reviews FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- notifications: Customers read/mark-read own notifications; admins create/manage
-- ----------------------------------------------------------------------------
CREATE POLICY "Customers read own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Customers mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins manage notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins delete notifications"
  ON public.notifications FOR DELETE
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- store_settings: Publicly readable storefront metadata; admins update
-- ----------------------------------------------------------------------------
CREATE POLICY "Public read store settings"
  ON public.store_settings FOR SELECT
  USING (TRUE);

CREATE POLICY "Admins manage store settings"
  ON public.store_settings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
