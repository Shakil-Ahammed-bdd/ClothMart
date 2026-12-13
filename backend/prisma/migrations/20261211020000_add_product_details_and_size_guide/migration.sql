-- AlterTable
ALTER TABLE "categories" ADD COLUMN "sizeGuide" JSONB;

-- AlterTable
ALTER TABLE "products" ADD COLUMN "details" JSONB,
ADD COLUMN "internalNotes" TEXT;
