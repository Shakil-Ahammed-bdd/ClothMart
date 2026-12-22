-- 1. Add independent storefront visibility flags to products (preserving all existing products as visible on both storefronts)
ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "showOnRetail" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showOnWholesale" BOOLEAN NOT NULL DEFAULT true;

UPDATE "products" SET "showOnRetail" = true WHERE "showOnRetail" IS NULL;
UPDATE "products" SET "showOnWholesale" = true WHERE "showOnWholesale" IS NULL;

ALTER TABLE "products"
  ALTER COLUMN "showOnRetail" SET DEFAULT true,
  ALTER COLUMN "showOnRetail" SET NOT NULL,
  ALTER COLUMN "showOnWholesale" SET DEFAULT true,
  ALTER COLUMN "showOnWholesale" SET NOT NULL;

CREATE INDEX IF NOT EXISTS "products_showOnRetail_idx" ON "products"("showOnRetail");
CREATE INDEX IF NOT EXISTS "products_showOnWholesale_idx" ON "products"("showOnWholesale");

-- 2. Allow deleting products safely without blocking on cart items (cart items cascade delete)
ALTER TABLE "cart_items" DROP CONSTRAINT IF EXISTS "cart_items_productId_fkey";
ALTER TABLE "cart_items" DROP CONSTRAINT IF EXISTS "cart_items_variantId_fkey";
ALTER TABLE "cart_items"
  ADD CONSTRAINT "cart_items_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cart_items"
  ADD CONSTRAINT "cart_items_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 3. Preserve historical order items & financial records when a product or variant is deleted
ALTER TABLE "order_items" ALTER COLUMN "productId" DROP NOT NULL;
ALTER TABLE "order_items" ALTER COLUMN "variantId" DROP NOT NULL;
ALTER TABLE "order_items" DROP CONSTRAINT IF EXISTS "order_items_productId_fkey";
ALTER TABLE "order_items" DROP CONSTRAINT IF EXISTS "order_items_variantId_fkey";
ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_variantId_fkey"
  FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE SET NULL ON UPDATE CASCADE;
