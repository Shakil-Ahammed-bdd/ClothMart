-- Non-destructive migration: Add Pre-Order fields to products, orders, and order_items
-- All existing records safely default to regular products/orders (isPreOrder = false).

ALTER TABLE "products"
  ADD COLUMN IF NOT EXISTS "isPreOrder" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "preOrderEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "preOrderExpectedArrival" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "preOrderEstimatedDelivery" TEXT,
  ADD COLUMN IF NOT EXISTS "preOrderQuantityLimit" INTEGER,
  ADD COLUMN IF NOT EXISTS "preOrderSoldCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "preOrderDescription" TEXT,
  ADD COLUMN IF NOT EXISTS "preOrderStartDate" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "preOrderEndDate" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "products_isPreOrder_idx" ON "products"("isPreOrder");

ALTER TABLE "orders"
  ADD COLUMN IF NOT EXISTS "isPreOrder" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "preOrderFulfillmentStage" TEXT,
  ADD COLUMN IF NOT EXISTS "preOrderExpectedArrival" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "orders_isPreOrder_idx" ON "orders"("isPreOrder");

ALTER TABLE "order_items"
  ADD COLUMN IF NOT EXISTS "isPreOrder" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "preOrderExpectedArrival" TIMESTAMP(3);
