-- Footer Links (Policies & Support)
CREATE TABLE IF NOT EXISTS "footer_links" (
  "id" SERIAL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "url" TEXT NOT NULL UNIQUE,
  "isEnabled" BOOLEAN NOT NULL DEFAULT true,
  "showOnRetail" BOOLEAN NOT NULL DEFAULT true,
  "showOnWholesale" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 1,
  "isSystem" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "footer_links_isEnabled_sortOrder_idx"
  ON "footer_links"("isEnabled", "sortOrder");

-- Seed the 9 existing Policies & Support footer links idempotently (no duplicates, preserves edits)
INSERT INTO "footer_links" ("title", "url", "isEnabled", "showOnRetail", "showOnWholesale", "sortOrder", "isSystem")
VALUES
  ('Track Order', '/track-order', true, true, true, 1, true),
  ('About Us', '/about', true, true, true, 2, true),
  ('FAQ', '/faq', true, true, true, 3, true),
  ('Shipping Policy', '/shipping-policy', true, true, true, 4, true),
  ('Return Policy', '/return-policy', true, true, true, 5, true),
  ('Exchange Policy', '/exchange-policy', true, true, true, 6, true),
  ('Refund Policy', '/refund-policy', true, true, true, 7, true),
  ('Contact Support', '/contact', true, true, true, 8, true),
  ('Admin Portal', '/admin/dashboard', true, true, true, 9, true)
ON CONFLICT ("url") DO NOTHING;

-- CMS Page Content for informational / policy pages (no dummy content inserted)
CREATE TABLE IF NOT EXISTS "website_page_contents" (
  "id" SERIAL PRIMARY KEY,
  "slug" TEXT NOT NULL UNIQUE,
  "title" TEXT NOT NULL,
  "subtitle" TEXT,
  "contentHtml" TEXT NOT NULL DEFAULT '',
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "showOnRetail" BOOLEAN NOT NULL DEFAULT true,
  "showOnWholesale" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "website_page_contents_slug_isPublished_idx"
  ON "website_page_contents"("slug", "isPublished");
