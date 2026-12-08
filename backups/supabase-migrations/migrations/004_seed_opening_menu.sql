-- ============================================================================
-- The Sweet Fix – Home Bakes
-- Migration 004: Initial Opening-Offer Seed Data (11 Products & 3 Categories)
-- Unconfirmed fields (ingredients, allergens, weight, portion_size,
-- original_price, preparation_time) are intentionally kept NULL.
-- ============================================================================

-- Store settings singleton
INSERT INTO public.store_settings (
  id, store_name, tagline, contact_email, instagram_handle,
  operating_hours, announcement_text, announcement_active, accepting_orders
)
VALUES (
  1,
  'The Sweet Fix – Home Bakes',
  'Happiness in Every Bite.',
  'hello@thesweetfix.bake',
  '@the_sweet_fix_20',
  'Tuesday – Sunday · 9:30 AM – 7:30 PM',
  '15% Off Your First Assorted Brownie Box + Complimentary Wax-Sealed Note',
  TRUE,
  TRUE
)
ON CONFLICT (id) DO NOTHING;

-- Categories
INSERT INTO public.categories (slug, name, description, display_order, is_active)
VALUES
  ('brownies', 'Brownies', 'Rich small-batch fudge brownies from our opening-offer menu.', 1, TRUE),
  ('blondies', 'Blondies', 'Golden, chewy blondies baked in small home-kitchen batches.', 2, TRUE),
  ('assorted-boxes', 'Assorted Boxes', 'Curated gift boxes pairing our brownies and blondies.', 3, TRUE)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  display_order = EXCLUDED.display_order;

-- Opening offers
INSERT INTO public.offers (title, badge_text, description, code, discount_type, discount_value, is_active)
VALUES
  (
    'First Assorted Box Welcome',
    'Opening Offer · 15% Off',
    'Enjoy 15% off your very first assorted brownie box—crafted fresh to order from our home studio.',
    'SWEETFIX15',
    'percentage',
    15,
    TRUE
  ),
  (
    'Handwritten Wax-Sealed Tasting Card',
    'Complimentary Upgrade',
    'Every assorted gift box booked this month includes a complimentary linen tasting card and satin ribbon.',
    'GIFTNOTE',
    'perk',
    0,
    TRUE
  )
ON CONFLICT DO NOTHING;

-- Default local delivery zone
INSERT INTO public.delivery_zones (name, postal_codes, delivery_fee, min_order_amount, estimated_eta, is_active)
VALUES
  ('Studio Pickup & Local Zone', ARRAY[]::TEXT[], 0, 0, 'Same-day / Next-day scheduled slot', TRUE)
ON CONFLICT (name) DO NOTHING;

-- 11 Opening-Offer Products
WITH cat AS (
  SELECT id, slug FROM public.categories
)
INSERT INTO public.products (
  sku, category_id, slug, name, description,
  ingredients, allergens, weight, portion_size,
  original_price, offer_price, stock_quantity,
  is_available, is_featured, is_active, is_temporary_image,
  preparation_time, tags
)
VALUES
  (
    'TSF-001',
    (SELECT id FROM cat WHERE slug = 'brownies'),
    'classic-dark-chocolate-brownie',
    'Classic Dark Chocolate Brownie',
    'Our signature small-batch Classic Dark Chocolate Brownie from the opening-offer menu, baked fresh for a rich chocolate crumb.',
    NULL, NULL, NULL, NULL, NULL, 200, 12,
    TRUE, TRUE, TRUE, TRUE, NULL, ARRAY['Opening Offer', 'Bestseller']
  ),
  (
    'TSF-002',
    (SELECT id FROM cat WHERE slug = 'brownies'),
    'double-chocolate-brownie',
    'Double Chocolate Brownie',
    'Double Chocolate Brownie crafted with layered chocolate richness for deep, fudgy indulgence in every bite.',
    NULL, NULL, NULL, NULL, NULL, 250, 10,
    TRUE, TRUE, TRUE, TRUE, NULL, ARRAY['Opening Offer', 'Signature']
  ),
  (
    'TSF-003',
    (SELECT id FROM cat WHERE slug = 'brownies'),
    'triple-chocolate-brownie',
    'Triple Chocolate Brownie',
    'Triple Chocolate Brownie featuring three layers of chocolate decadence, baked fresh in our home kitchen.',
    NULL, NULL, NULL, NULL, NULL, 280, 8,
    TRUE, TRUE, TRUE, TRUE, NULL, ARRAY['Opening Offer', 'Bestseller']
  ),
  (
    'TSF-004',
    (SELECT id FROM cat WHERE slug = 'brownies'),
    'nutty-brownie',
    'Nutty Brownie',
    'Rich chocolate fudge brownie paired with crunchy roasted nuts for balanced texture and warmth.',
    NULL, NULL, NULL, NULL, NULL, 250, 10,
    TRUE, FALSE, TRUE, TRUE, NULL, ARRAY['Opening Offer']
  ),
  (
    'TSF-005',
    (SELECT id FROM cat WHERE slug = 'brownies'),
    'nutella-brownie',
    'Nutella Brownie',
    'Fudgy chocolate brownie swirled with creamy hazelnut-cocoa Nutella goodness.',
    NULL, NULL, NULL, NULL, NULL, 250, 9,
    TRUE, TRUE, TRUE, TRUE, NULL, ARRAY['Opening Offer', 'Bestseller']
  ),
  (
    'TSF-006',
    (SELECT id FROM cat WHERE slug = 'brownies'),
    'lava-chocolate-brownie',
    'Lava Chocolate Brownie',
    'Warm, ultra-rich Lava Chocolate Brownie with an irresistibly gooey chocolate centre.',
    NULL, NULL, NULL, NULL, NULL, 300, 6,
    TRUE, TRUE, TRUE, TRUE, NULL, ARRAY['Opening Offer', 'Signature']
  ),
  (
    'TSF-007',
    (SELECT id FROM cat WHERE slug = 'blondies'),
    'white-chocolate-blondie',
    'White Chocolate Blondie',
    'Golden, chewy White Chocolate Blondie with sweet caramelized notes and creamy white chocolate.',
    NULL, NULL, NULL, NULL, NULL, 250, 10,
    TRUE, FALSE, TRUE, TRUE, NULL, ARRAY['Opening Offer']
  ),
  (
    'TSF-008',
    (SELECT id FROM cat WHERE slug = 'blondies'),
    'chocolate-loaded-blondie',
    'Chocolate Loaded Blondie',
    'Soft golden blondie generously loaded with chocolate throughout for a decadent caramel-and-cocoa pairing.',
    NULL, NULL, NULL, NULL, NULL, 280, 8,
    TRUE, TRUE, TRUE, TRUE, NULL, ARRAY['Opening Offer', 'Bestseller']
  ),
  (
    'TSF-009',
    (SELECT id FROM cat WHERE slug = 'blondies'),
    'triple-chocolate-blondie',
    'Triple Chocolate Blondie',
    'Our indulgent Triple Chocolate Blondie combining buttery blondie texture with three chocolates.',
    NULL, NULL, NULL, NULL, NULL, 300, 7,
    TRUE, FALSE, TRUE, TRUE, NULL, ARRAY['Opening Offer', 'Signature']
  ),
  (
    'TSF-010',
    (SELECT id FROM cat WHERE slug = 'blondies'),
    'double-chocolate-blondie',
    'Double Chocolate Blondie',
    'Golden blondie baked with a double chocolate twist—chewy edges and a rich, velvety centre.',
    NULL, NULL, NULL, NULL, NULL, 250, 10,
    TRUE, FALSE, TRUE, TRUE, NULL, ARRAY['Opening Offer']
  ),
  (
    'TSF-011',
    (SELECT id FROM cat WHERE slug = 'assorted-boxes'),
    'assorted-brownie-box',
    'Assorted Brownie Box',
    'Curated Assorted Brownie Box bringing together house-favourite brownies and blondies in one gift-ready box.',
    NULL, NULL, NULL, NULL, NULL, 280, 10,
    TRUE, TRUE, TRUE, TRUE, NULL, ARRAY['Opening Offer', 'Bestseller', 'Signature']
  )
ON CONFLICT (sku) DO NOTHING;

-- Temporary product images (replace with uploaded storage URLs in Admin)
INSERT INTO public.product_images (product_id, image_url, alt_text, is_primary, sort_order, is_temporary)
SELECT
  p.id,
  CASE
    WHEN c.slug = 'blondies' THEN '/images/caramel-blondies.jpg'
    WHEN c.slug = 'assorted-boxes' THEN '/images/assorted-box.jpg'
    WHEN p.sku IN ('TSF-002', 'TSF-004', 'TSF-006') THEN '/images/fudge-brownies.jpg'
    ELSE '/images/hero-brownies.jpg'
  END,
  p.name,
  TRUE,
  0,
  TRUE
FROM public.products p
JOIN public.categories c ON c.id = p.category_id
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_images pi WHERE pi.product_id = p.id
);
