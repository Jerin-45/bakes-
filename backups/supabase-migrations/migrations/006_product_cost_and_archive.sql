-- ============================================================================
-- The Sweet Fix – Home Bakes
-- Migration 006: Add production_cost & is_archived to products
-- Preserves historical order_items snapshots when prices change or items archive
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS production_cost NUMERIC(10, 2)
    CHECK (production_cost IS NULL OR production_cost >= 0),
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_products_active_archived
  ON public.products(is_active, is_archived, is_featured);
