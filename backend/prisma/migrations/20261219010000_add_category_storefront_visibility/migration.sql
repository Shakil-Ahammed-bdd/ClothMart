-- Add independent storefront visibility flags without changing existing category records.
ALTER TABLE "categories"
  ADD COLUMN IF NOT EXISTS "showOnRetail" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showOnWholesale" BOOLEAN NOT NULL DEFAULT true;

-- Keep this migration safe if a deployment already has nullable versions of either field.
UPDATE "categories" SET "showOnRetail" = true WHERE "showOnRetail" IS NULL;
UPDATE "categories" SET "showOnWholesale" = true WHERE "showOnWholesale" IS NULL;

ALTER TABLE "categories"
  ALTER COLUMN "showOnRetail" SET DEFAULT true,
  ALTER COLUMN "showOnRetail" SET NOT NULL,
  ALTER COLUMN "showOnWholesale" SET DEFAULT true,
  ALTER COLUMN "showOnWholesale" SET NOT NULL;
