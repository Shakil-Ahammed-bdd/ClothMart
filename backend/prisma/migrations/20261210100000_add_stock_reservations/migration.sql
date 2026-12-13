-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "ReservationStatus" AS ENUM ('ACTIVE', 'CONVERTED', 'RELEASED', 'EXPIRED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "stock_reservations" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER,
    "sessionKey" TEXT,
    "productId" INTEGER NOT NULL,
    "variantId" INTEGER NOT NULL,
    "orderType" "OrderType" NOT NULL DEFAULT 'RETAIL',
    "quantity" INTEGER NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_reservations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "stock_reservations_userId_status_idx" ON "stock_reservations"("userId", "status");
CREATE INDEX IF NOT EXISTS "stock_reservations_sessionKey_status_idx" ON "stock_reservations"("sessionKey", "status");
CREATE INDEX IF NOT EXISTS "stock_reservations_variantId_status_expiresAt_idx" ON "stock_reservations"("variantId", "status", "expiresAt");
CREATE INDEX IF NOT EXISTS "stock_reservations_status_expiresAt_idx" ON "stock_reservations"("status", "expiresAt");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
