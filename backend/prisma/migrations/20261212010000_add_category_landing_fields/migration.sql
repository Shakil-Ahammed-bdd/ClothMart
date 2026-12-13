-- Additive migration: add dynamic category landing page & SEO fields to categories
ALTER TABLE "categories"
  ADD COLUMN IF NOT EXISTS "heading" TEXT,
  ADD COLUMN IF NOT EXISTS "subtitle" TEXT,
  ADD COLUMN IF NOT EXISTS "bannerUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "mobileBannerUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "bannerAlt" TEXT,
  ADD COLUMN IF NOT EXISTS "showBanner" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showDescription" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "isFeatured" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "showInNav" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "seoTitle" TEXT,
  ADD COLUMN IF NOT EXISTS "seoDescription" TEXT,
  ADD COLUMN IF NOT EXISTS "seoKeywords" TEXT;
