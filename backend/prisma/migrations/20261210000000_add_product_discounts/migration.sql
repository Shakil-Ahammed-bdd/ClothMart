-- AlterTable: Add basePrice, retailDiscountPct, wholesaleDiscountPct to products
ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "basePrice" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "retailDiscountPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "wholesaleDiscountPct" DECIMAL(5,2) NOT NULL DEFAULT 0;

-- Backfill basePrice for existing products cleanly using retailPrice
UPDATE "products"
SET "basePrice" = "retailPrice"
WHERE "basePrice" IS NULL;
