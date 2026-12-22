-- Super Admin flag (preserves all existing users; promotes seeded root admin only)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false;
UPDATE "users" SET "isSuperAdmin" = true WHERE LOWER("email") = 'admin@gmail.com' AND "role" = 'ADMIN';

-- Business Investments
CREATE TABLE IF NOT EXISTS "business_investments" (
  "id" SERIAL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "amount" DECIMAL(14, 2) NOT NULL,
  "investmentDate" TIMESTAMP(3) NOT NULL,
  "source" TEXT NOT NULL DEFAULT 'Personal Investment',
  "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
  "description" TEXT,
  "receiptUrl" TEXT,
  "isDeleted" BOOLEAN NOT NULL DEFAULT false,
  "createdById" INTEGER,
  "updatedById" INTEGER,
  "deletedById" INTEGER,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "business_investments_isDeleted_investmentDate_idx"
  ON "business_investments"("isDeleted", "investmentDate");

-- Business Operating Expenses
CREATE TABLE IF NOT EXISTS "business_expenses" (
  "id" SERIAL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "amount" DECIMAL(14, 2) NOT NULL,
  "expenseDate" TIMESTAMP(3) NOT NULL,
  "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
  "description" TEXT,
  "receiptUrl" TEXT,
  "isDeleted" BOOLEAN NOT NULL DEFAULT false,
  "createdById" INTEGER,
  "updatedById" INTEGER,
  "deletedById" INTEGER,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "business_expenses_isDeleted_expenseDate_idx"
  ON "business_expenses"("isDeleted", "expenseDate");
CREATE INDEX IF NOT EXISTS "business_expenses_category_idx"
  ON "business_expenses"("category");

-- Product Procurements / Purchases
CREATE TABLE IF NOT EXISTS "product_procurements" (
  "id" SERIAL PRIMARY KEY,
  "productId" INTEGER,
  "productName" TEXT NOT NULL,
  "categoryName" TEXT,
  "supplierName" TEXT NOT NULL,
  "supplierContact" TEXT,
  "quantity" INTEGER NOT NULL,
  "unitCost" DECIMAL(12, 2) NOT NULL,
  "totalCost" DECIMAL(14, 2) NOT NULL,
  "paidAmount" DECIMAL(14, 2) NOT NULL DEFAULT 0,
  "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
  "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
  "purchaseDate" TIMESTAMP(3) NOT NULL,
  "invoiceUrl" TEXT,
  "notes" TEXT,
  "isDeleted" BOOLEAN NOT NULL DEFAULT false,
  "createdById" INTEGER,
  "updatedById" INTEGER,
  "deletedById" INTEGER,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "product_procurements_isDeleted_purchaseDate_idx"
  ON "product_procurements"("isDeleted", "purchaseDate");
CREATE INDEX IF NOT EXISTS "product_procurements_productId_idx"
  ON "product_procurements"("productId");
CREATE INDEX IF NOT EXISTS "product_procurements_paymentStatus_idx"
  ON "product_procurements"("paymentStatus");

-- Other Business Cash Inflows / Outflows
CREATE TABLE IF NOT EXISTS "finance_cash_entries" (
  "id" SERIAL PRIMARY KEY,
  "entryType" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "amount" DECIMAL(14, 2) NOT NULL,
  "entryDate" TIMESTAMP(3) NOT NULL,
  "paymentMethod" TEXT NOT NULL DEFAULT 'Cash',
  "description" TEXT,
  "isDeleted" BOOLEAN NOT NULL DEFAULT false,
  "createdById" INTEGER,
  "deletedById" INTEGER,
  "deletedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "finance_cash_entries_isDeleted_entryDate_idx"
  ON "finance_cash_entries"("isDeleted", "entryDate");
