// backend/src/scripts/seedKidsCatalog.js
// Idempotent additive seeder for ClothMart's Baby & Kids fashion categories and products.
// Never deletes or overwrites existing records.

import prisma from '../config/prismaClient.js';

const CATEGORIES_TO_ENSURE = [
  { name: 'Baby Girls', slug: 'baby-girls', sortOrder: 1, description: 'Frocks, dresses, and everyday outfits for baby girls', imageUrl: 'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?w=600&auto=format&fit=crop&q=80' },
  { name: 'Baby Boys', slug: 'baby-boys', sortOrder: 2, description: 'Smart shirts, sets, and casual wear for baby boys', imageUrl: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=600&auto=format&fit=crop&q=80' },
  { name: 'Newborn Clothing', slug: 'newborn-clothing', sortOrder: 3, description: 'Ultra-soft cotton rompers and bodysuits for newborns', imageUrl: 'https://images.unsplash.com/photo-1522771930-78848d9293e8?w=600&auto=format&fit=crop&q=80' },
  { name: 'Dresses & Party Wear', slug: 'dresses-party-wear', sortOrder: 4, description: 'Festive party frocks, birthday outfits, and special occasion wear', imageUrl: 'https://images.unsplash.com/photo-1519238359922-989348752efb?w=600&auto=format&fit=crop&q=80' },
  { name: 'Rompers & Sets', slug: 'rompers-sets', sortOrder: 5, description: 'Coordinated 2-piece and 3-piece baby clothing sets', imageUrl: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=600&auto=format&fit=crop&q=80' },
  { name: 'Sweaters & Jackets', slug: 'sweaters-jackets', sortOrder: 6, description: 'Cozy knit sweaters, cardigans, and winter jackets for kids', imageUrl: 'https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=600&auto=format&fit=crop&q=80' },
  { name: 'Shoes', slug: 'shoes', sortOrder: 7, description: 'Soft-sole booties, toddler sneakers, and party shoes', imageUrl: 'https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=600&auto=format&fit=crop&q=80' },
  { name: 'Bags & Accessories', slug: 'accessories', sortOrder: 8, description: 'Kids backpacks, hats, bibs, socks, and hair accessories', imageUrl: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=600&auto=format&fit=crop&q=80' },
  { name: 'Toys & Gift Sets', slug: 'gift-sets', sortOrder: 9, description: 'Curated newborn gift boxes and soft plush play toys', imageUrl: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=600&auto=format&fit=crop&q=80' },
  { name: 'Mother & Baby Essentials', slug: 'mother-baby-essentials', sortOrder: 10, description: 'Feeding bibs, swaddles, and daily care essentials', imageUrl: 'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?w=600&auto=format&fit=crop&q=80' },
];

const PRODUCTS_TO_ENSURE = [
  {
    name: 'Blossom Cotton Party Frock',
    slug: 'blossom-cotton-party-frock',
    categorySlug: 'baby-girls',
    description: 'Breathable 100% combed cotton party frock with delicate bow detailing, designed for baby girls aged 6 months to 5 years.',
    basePrice: 1450,
    retailDiscountPct: 15,
    wholesaleDiscountPct: 30,
    moq: 12,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    image: 'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?w=700&auto=format&fit=crop&q=80',
    variants: [
      { size: '1-2Y', color: 'Blush Pink', stock: 24 },
      { size: '2-3Y', color: 'Blush Pink', stock: 18 },
      { size: '3-4Y', color: 'Ivory', stock: 15 },
    ],
  },
  {
    name: 'Little Gentleman 2-Piece Shirt & Shorts Set',
    slug: 'little-gentleman-shirt-shorts-set',
    categorySlug: 'baby-boys',
    description: 'Smart soft-cotton collared shirt paired with elastic-waist chino shorts for active baby boys.',
    basePrice: 1300,
    retailDiscountPct: 10,
    wholesaleDiscountPct: 28,
    moq: 15,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    image: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?w=700&auto=format&fit=crop&q=80',
    variants: [
      { size: '1-2Y', color: 'Sky Blue', stock: 20 },
      { size: '2-3Y', color: 'Navy', stock: 22 },
      { size: '4-5Y', color: 'Navy', stock: 16 },
    ],
  },
  {
    name: 'CloudSoft Organic Newborn Romper Set (3-Pack)',
    slug: 'cloudsoft-organic-newborn-romper-set',
    categorySlug: 'newborn-clothing',
    description: 'Ultra-gentle snap-button newborn rompers crafted from chemical-free breathable cotton jersey.',
    basePrice: 1100,
    retailDiscountPct: 10,
    wholesaleDiscountPct: 25,
    moq: 20,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    image: 'https://images.unsplash.com/photo-1522771930-78848d9293e8?w=700&auto=format&fit=crop&q=80',
    variants: [
      { size: '0-3M', color: 'Cream', stock: 30 },
      { size: '3-6M', color: 'Mint', stock: 25 },
      { size: '6-9M', color: 'Cream', stock: 20 },
    ],
  },
  {
    name: 'Velvet Rosette Winter Party Dress',
    slug: 'velvet-rosette-winter-party-dress',
    categorySlug: 'dresses-party-wear',
    description: 'Warm lined velvet festive dress with flared skirt, ideal for winter birthdays and family celebrations.',
    basePrice: 2100,
    retailDiscountPct: 15,
    wholesaleDiscountPct: 30,
    moq: 10,
    isFeatured: true,
    isNewArrival: false,
    isBestSeller: true,
    image: 'https://images.unsplash.com/photo-1519238359922-989348752efb?w=700&auto=format&fit=crop&q=80',
    variants: [
      { size: '2-3Y', color: 'Rose Red', stock: 14 },
      { size: '3-4Y', color: 'Rose Red', stock: 16 },
      { size: '4-5Y', color: 'Maroon', stock: 12 },
    ],
  },
  {
    name: 'Cozy Knit Cable Baby Sweater',
    slug: 'cozy-knit-cable-baby-sweater',
    categorySlug: 'sweaters-jackets',
    description: 'Soft itch-free acrylic-cotton cable-knit pullover sweater keeping kids warm without bulk.',
    basePrice: 1400,
    retailDiscountPct: 12,
    wholesaleDiscountPct: 28,
    moq: 15,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: false,
    image: 'https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=700&auto=format&fit=crop&q=80',
    variants: [
      { size: '1-2Y', color: 'Mustard', stock: 18 },
      { size: '2-3Y', color: 'Cream', stock: 20 },
      { size: '4-5Y', color: 'Olive', stock: 14 },
    ],
  },
  {
    name: 'Bear-Ear Hooded Toddler Puffer Jacket',
    slug: 'bear-ear-hooded-toddler-puffer-jacket',
    categorySlug: 'winter-collection',
    description: 'Lightweight fleece-lined hooded winter puffer jacket with smooth zipper guard for toddlers.',
    basePrice: 2200,
    retailDiscountPct: 18,
    wholesaleDiscountPct: 32,
    moq: 10,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    image: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=700&auto=format&fit=crop&q=80',
    variants: [
      { size: '1-2Y', color: 'Caramel', stock: 15 },
      { size: '2-3Y', color: 'Navy', stock: 18 },
      { size: '4-5Y', color: 'Navy', stock: 12 },
    ],
  },
  {
    name: 'First-Step Anti-Slip Toddler Sneakers',
    slug: 'first-step-anti-slip-toddler-sneakers',
    categorySlug: 'shoes',
    description: 'Flexible breathable mesh toddler shoes with cushioned sole and easy Velcro strap.',
    basePrice: 950,
    retailDiscountPct: 10,
    wholesaleDiscountPct: 25,
    moq: 15,
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: true,
    image: 'https://images.unsplash.com/photo-1514989940723-e8e51635b782?w=700&auto=format&fit=crop&q=80',
    variants: [
      { size: 'EU 20', color: 'White', stock: 22 },
      { size: 'EU 22', color: 'Pink', stock: 20 },
      { size: 'EU 24', color: 'Blue', stock: 18 },
    ],
  },
  {
    name: 'Bunny Plush Mini Kids Backpack & Bibs Set',
    slug: 'bunny-plush-kids-backpack-bibs',
    categorySlug: 'accessories',
    description: 'Lightweight preschool backpack paired with 2 waterproof cotton snap bibs.',
    basePrice: 850,
    retailDiscountPct: 10,
    wholesaleDiscountPct: 25,
    moq: 18,
    isFeatured: false,
    isNewArrival: true,
    isBestSeller: false,
    image: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?w=700&auto=format&fit=crop&q=80',
    variants: [
      { size: 'Free Size', color: 'Pastel Pink', stock: 25 },
      { size: 'Free Size', color: 'Sky Blue', stock: 25 },
    ],
  },
  {
    name: 'Deluxe 7-Piece Newborn Welcome Gift Box',
    slug: 'deluxe-newborn-welcome-gift-box',
    categorySlug: 'gift-sets',
    description: 'Curated baby shower gift box featuring romper, cap, mittens, booties, bib, swaddle wrap, and plush rattle.',
    basePrice: 2400,
    retailDiscountPct: 12,
    wholesaleDiscountPct: 28,
    moq: 10,
    isFeatured: true,
    isNewArrival: true,
    isBestSeller: true,
    image: 'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?w=700&auto=format&fit=crop&q=80',
    variants: [
      { size: '0-6M', color: 'Cream Gold', stock: 20 },
      { size: '0-6M', color: 'Soft Pink', stock: 16 },
      { size: '0-6M', color: 'Baby Blue', stock: 16 },
    ],
  },
];

async function main() {
  const categoryMap = {};
  for (const cat of CATEGORIES_TO_ENSURE) {
    const existing = await prisma.category.findFirst({
      where: { OR: [{ slug: cat.slug }, { name: cat.name }] },
    });
    if (existing) {
      const updated = await prisma.category.update({
        where: { id: existing.id },
        data: {
          imageUrl: existing.imageUrl || cat.imageUrl,
          description: existing.description || cat.description,
        },
      });
      categoryMap[cat.slug] = updated.id;
    } else {
      const created = await prisma.category.create({ data: cat });
      categoryMap[cat.slug] = created.id;
    }
  }

  // Also ensure existing Winter Collection has an image if missing
  await prisma.category.updateMany({
    where: { slug: 'winter-collection', imageUrl: null },
    data: { imageUrl: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=600&auto=format&fit=crop&q=80' },
  });

  const createdProducts = [];
  for (const p of PRODUCTS_TO_ENSURE) {
    const existing = await prisma.product.findUnique({ where: { slug: p.slug } });
    if (existing) continue;

    const categoryId = categoryMap[p.categorySlug];
    if (!categoryId) continue;

    const retailPrice = Math.round(p.basePrice * (1 - p.retailDiscountPct / 100));
    const wholesalePrice = Math.round(p.basePrice * (1 - p.wholesaleDiscountPct / 100));

    const created = await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        categoryId,
        basePrice: p.basePrice,
        retailDiscountPct: p.retailDiscountPct,
        wholesaleDiscountPct: p.wholesaleDiscountPct,
        retailPrice,
        wholesalePrice,
        moq: p.moq,
        isActive: true,
        isFeatured: p.isFeatured,
        isNewArrival: p.isNewArrival,
        isBestSeller: p.isBestSeller,
        images: {
          create: [{ url: p.image, isPrimary: true }],
        },
        variants: {
          create: p.variants.map((v, idx) => ({
            size: v.size,
            color: v.color,
            stock: v.stock,
            sku: `CM-${p.slug.slice(0, 6).toUpperCase()}-${idx + 1}`,
          })),
        },
      },
    });
    createdProducts.push(created.name);
  }

  console.log('SEED_KIDS_DONE', JSON.stringify({ categoriesEnsured: Object.keys(categoryMap).length, newProductsCreated: createdProducts }));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
