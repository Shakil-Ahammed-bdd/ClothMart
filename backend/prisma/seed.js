// backend/prisma/seed.js
// Seeds the database with:
//   • Initial ADMIN account (admin@gmail.com, Admin123)
//   • Standard demo/test users (tanvir@gmail.com, sumaiya@gmail.com, farhan@gmail.com, bexi@apparel.com)
//   • 8 starter categories
//   • 8 rich starter products with variants & images
//   • Initial wholesale application for testing
//
// Run from the backend directory:
//   npm run db:seed  (or node prisma/seed.js)

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { SAMPLE_WHOLESALE_PRODUCTS } from '../src/services/product.service.js';

const prisma = new PrismaClient();

const ADMIN_NAME = 'Admin';
const ADMIN_EMAIL = 'admin@gmail.com';
const ADMIN_PASSWORD = 'Admin123';
const SALT_ROUNDS = 12;

async function main() {
  console.log('🌱 Starting ClothMart database seed...\n');

  // ── 1. Admin account initialization (Idempotent) ───────────────
  const existingAdmin = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
  });

  if (existingAdmin) {
    if (existingAdmin.role !== 'ADMIN') {
      console.error(
        `❌ [SECURITY CONFLICT] Account with ${ADMIN_EMAIL} exists with role "${existingAdmin.role}". Halting seed.`
      );
      process.exit(1);
    }
    console.log(`ℹ️ Admin account "${ADMIN_EMAIL}" already exists as ADMIN. Preserving existing account.`);
  } else {
    const hashed = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);
    const admin = await prisma.user.create({
      data: {
        name: ADMIN_NAME,
        email: ADMIN_EMAIL,
        password: hashed,
        role: 'ADMIN',
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
      },
    });

    console.log('✅ Initial Admin created:');
    console.log(`   Username : ${admin.name}`);
    console.log(`   Email    : ${admin.email}`);
    console.log(`   Role     : ${admin.role}`);
    console.log(`   Status   : ${admin.isActive ? 'ACTIVE' : 'INACTIVE'}\n`);
  }

  // ── 2. Demo & Test Users ─────────────────────────────────────────
  const customerPasswordHash = await bcrypt.hash('Password123', SALT_ROUNDS);

  const demoUsers = [
    {
      name: 'Tanvir Hossain',
      email: 'tanvir@gmail.com',
      password: customerPasswordHash,
      phone: '01711223344',
      role: 'CUSTOMER',
      isActive: true,
    },
    {
      name: 'Sumaiya Akter',
      email: 'sumaiya@gmail.com',
      password: customerPasswordHash,
      phone: '01822334455',
      role: 'CUSTOMER',
      isActive: true,
    },
    {
      name: 'Md. Farhan',
      email: 'farhan@gmail.com',
      password: customerPasswordHash,
      phone: '01933445566',
      role: 'CUSTOMER',
      isActive: false, // Explicitly deactivated
    },
    {
      name: 'Bexi Fashions Ltd',
      email: 'bexi@apparel.com',
      password: customerPasswordHash,
      phone: '01811000222',
      role: 'WHOLESALE_CUSTOMER',
      isActive: true,
    },
  ];

  for (const u of demoUsers) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        role: u.role,
        isActive: u.isActive,
        phone: u.phone,
      },
      create: u,
    });
  }
  console.log(`✅ ${demoUsers.length} test users verified/seeded.`);

  // ── 3. Categories ─────────────────────────────────────────────
  const categories = [
    { name: "Men's Shirts", slug: 'mens-shirts', sortOrder: 1 },
    { name: "Men's Pants", slug: 'mens-pants', sortOrder: 2 },
    { name: "Women's Tops", slug: 'womens-tops', sortOrder: 3 },
    { name: "Women's Dresses", slug: 'womens-dresses', sortOrder: 4 },
    { name: "Kids' Wear", slug: 'kids-wear', sortOrder: 5 },
    { name: 'Winter Collection', slug: 'winter-collection', sortOrder: 6 },
    { name: 'Summer Collection', slug: 'summer-collection', sortOrder: 7 },
    { name: 'Sportswear', slug: 'sportswear', sortOrder: 8 },
  ];

  const categoryMap = new Map();
  for (const cat of categories) {
    const createdCat = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: { ...cat, isActive: true },
    });
    categoryMap.set(cat.slug, createdCat.id);
  }
  console.log(`✅ ${categories.length} categories seeded successfully.`);

  // ── 4. Products with Variants & Images ─────────────────────────
  for (const prod of SAMPLE_WHOLESALE_PRODUCTS) {
    const categoryId = categoryMap.get(prod.category.slug) || 1;

    const upsertedProduct = await prisma.product.upsert({
      where: { slug: prod.slug },
      update: {
        name: prod.name,
        description: prod.description,
        categoryId,
        retailPrice: prod.retailPrice,
        wholesalePrice: prod.wholesalePrice,
        moq: prod.moq,
        isActive: prod.isActive ?? true,
      },
      create: {
        name: prod.name,
        slug: prod.slug,
        description: prod.description,
        categoryId,
        retailPrice: prod.retailPrice,
        wholesalePrice: prod.wholesalePrice,
        moq: prod.moq,
        isActive: prod.isActive ?? true,
      },
    });

    // Clean existing variants & images for this product to prevent duplicate SKU constraints
    await prisma.productVariant.deleteMany({ where: { productId: upsertedProduct.id } });
    await prisma.productImage.deleteMany({ where: { productId: upsertedProduct.id } });

    // Seed Images
    if (prod.images && prod.images.length > 0) {
      await prisma.productImage.createMany({
        data: prod.images.map((img) => ({
          productId: upsertedProduct.id,
          url: img.url,
          isPrimary: img.isPrimary ?? false,
        })),
      });
    }

    // Seed Variants
    if (prod.variants && prod.variants.length > 0) {
      await prisma.productVariant.createMany({
        data: prod.variants.map((v) => ({
          productId: upsertedProduct.id,
          size: v.size,
          color: v.color,
          stock: v.stock,
          sku: `${v.sku}-${upsertedProduct.id}`,
        })),
      });
    }
  }
  console.log(`✅ ${SAMPLE_WHOLESALE_PRODUCTS.length} catalogue products seeded with variants and images.`);

  // ── 5. Wholesale Application for Tanvir ─────────────────────────
  const tanvirUser = await prisma.user.findUnique({ where: { email: 'tanvir@gmail.com' } });
  if (tanvirUser) {
    await prisma.wholesaleApplication.upsert({
      where: { userId: tanvirUser.id },
      update: {},
      create: {
        userId: tanvirUser.id,
        businessName: 'Chittagong Fashion Hub',
        contactPerson: 'Rahim Chowdhury',
        businessEmail: 'rahim@chittagongfashion.com',
        phone: '01811223344',
        businessAddress: '12 GEC Circle, Agrabad, Chittagong',
        businessType: 'Retailer',
        description: 'We run 3 retail outlets in Chittagong and require regular wholesale orders of shirts and panjabis.',
        tradeLicense: 'TRAD/CTG/2024/9841',
        taxId: 'TIN-482019482',
        website: 'https://chittagongfashion.com',
        status: 'PENDING',
      },
    });
    console.log('✅ Sample wholesale application seeded for tanvir@gmail.com.');
  }

  console.log('\n🎉 Seed complete!');
}

main()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
