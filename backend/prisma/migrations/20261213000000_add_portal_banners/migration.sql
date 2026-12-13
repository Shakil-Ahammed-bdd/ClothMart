-- Additive migration: dedicated portal-scoped banners table for Retail & Wholesale
DO $$ BEGIN
  CREATE TYPE "BannerPortal" AS ENUM ('RETAIL', 'WHOLESALE');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "banners" (
  "id" SERIAL NOT NULL,
  "portal" "BannerPortal" NOT NULL DEFAULT 'RETAIL',
  "title" TEXT,
  "subtitle" TEXT,
  "imageUrl" TEXT NOT NULL,
  "buttonText" TEXT,
  "buttonLink" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 1,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "banners_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "banners_portal_isActive_sortOrder_idx"
  ON "banners"("portal", "isActive", "sortOrder");
