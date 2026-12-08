# Supabase Setup & Migration Guide — The Sweet Fix – Home Bakes

## 1. Configure `.env.local`
Edit `.env.local` in the project root (already ignored by `.gitignore`) with your Supabase **Project URL** and **Publishable / Anon Key** from **Project Settings → API**:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

> **Security Note:** Never add `SUPABASE_SERVICE_ROLE_KEY` or database passwords to `.env.local` or any `VITE_*` client variable.

---

## 2. Execute SQL Migrations in the Supabase SQL Editor
Open your Supabase Dashboard → **SQL Editor** → **New query**, and run each migration file in exact numerical order:

1. `supabase/migrations/001_schema.sql` — Creates all 17 tables (`profiles`, `user_roles`, `categories`, `products`, `product_images`, `offers`, `coupons`, `cart_items`, `delivery_zones`, `addresses`, `orders`, `order_items`, `payments`, `expenses`, `reviews`, `notifications`, `store_settings`), foreign keys, indexes, constraints, and triggers (`set_updated_at`, `handle_new_user`).
2. `supabase/migrations/002_rls_policies.sql` — Enables Row Level Security on all 17 tables, adds `public.is_admin()`, enforces customer private data isolation, enables public read access for active products, and prevents customers from assigning themselves admin roles.
3. `supabase/migrations/003_storage_buckets.sql` — Creates the public `product-images` bucket (admin write, public read) and private `invoices` bucket (customer folder read, admin manage).
4. `supabase/migrations/004_seed_opening_menu.sql` — Seeds `store_settings`, the 3 categories (`brownies`, `blondies`, `assorted-boxes`), opening offers, default delivery zone, and the 11 opening-offer products (`TSF-001` through `TSF-011`) with unconfirmed fields left as `NULL`.
5. `supabase/migrations/005_profile_phone_trigger.sql` — Updates `handle_new_user()` so customer `phone` metadata from `/register` is stored in `public.profiles`.
6. `supabase/migrations/006_product_cost_and_archive.sql` — Adds `production_cost` and `is_archived` columns on `public.products` to support gross profit tracking and safe archiving.
7. `supabase/migrations/007_offers_coupons_engine.sql` — Extends `offers` and `coupons` with offer types, eligibility, usage limits, expiry RLS filtering, and the `validate_and_price_cart` backend pricing RPC.
8. `supabase/migrations/008_checkout_and_capacity.sql` — Adds bakery fulfillment settings (`delivery_enabled`, `pickup_enabled`, `daily_baking_capacity`, `available_time_slots`, `offline_payment_enabled`), order checkout fields, `order_number_seq` (`SF-1001+`), `get_daily_capacity_status`, and atomic `create_order_atomic` RPC.
9. `supabase/migrations/009_order_management_lifecycle.sql` — Migrates orders to the 7 canonical statuses, creates `order_status_history`, adds cancellation reasons & refund tracking, adds `admin_update_order_status` RPC (with automatic stock restoration & refund updates), and enables Supabase Realtime.

---

## 3. Promote Your First Admin Account
Sign up once through `/profile` (or create a user in **Authentication → Users**). Every new user automatically receives the `'customer'` role in `public.user_roles`.

To promote the bakery owner to `'admin'`, run this in the **Supabase SQL Editor** (runs with postgres privilege):

```sql
UPDATE public.user_roles
SET role = 'admin'
WHERE user_id = (
  SELECT id FROM auth.users WHERE email = 'owner@thesweetfix.bake'
);
```

Once promoted, sign in at `/admin/login` to manage products, upload original images to the `product-images` bucket, and confirm product weights, ingredients, allergens, and original prices.
