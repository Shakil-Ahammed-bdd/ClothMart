-- AlterTable
ALTER TABLE "categories" ADD COLUMN "parentId" INTEGER;

-- AlterTable
ALTER TABLE "products" ADD COLUMN "isBestSeller" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "isNewArrival" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;
