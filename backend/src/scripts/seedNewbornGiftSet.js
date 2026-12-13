// backend/src/scripts/seedNewbornGiftSet.js
// Idempotent seeder for a structured 20-Piece Quilted Newborn Gift Set showcasing all PDP tabs,
// measurements, category-specific size guide, and private Owner Review Only internalNotes.

import prisma from '../config/prismaClient.js';

const STRUCTURED_DETAILS = {
  overview:
    'A thoughtfully curated quilted cotton newborn gift set designed to keep babies warm, comfortable, and cozy during cooler months. Ideal for welcoming newborns or gifting at baby showers.',
  productDetails: {
    productType: 'Newborn Winter Gift Set',
    totalPieces: '20 Pieces (Advertised Set)',
    material: 'Soft Quilted Combed Cotton',
    color: 'Cream Gold & Warm Pastels',
    design: 'Gentle Minimalist Quilt Pattern',
    gender: 'Unisex (Baby Boy & Baby Girl)',
    sleeves: 'Long Sleeve',
    season: 'Winter & Mild Cool Weather',
    suitableFor: 'Newborn (0–6 Months)',
    sizeLabel: '59',
    approxBabyWeight: '3.5–7 kg',
  },
  features: [
    'Ultra-soft quilted cotton gentle on delicate newborn skin',
    'Complete head-to-toe winter warmth with romper, tops, pants, cap, mittens, and booties',
    'Includes hooded wrap blanket and matching nursery pillow for daily convenience',
    'Breathable natural cotton layer helps prevent overheating indoors',
    'Presented cleanly for baby shower or newborn welcome gifting',
  ],
  measurements: [
    { sl: 1, item: 'Quilted Long-Sleeve Romper', qty: '1', lenIn: '13', widIn: '22', lenCm: '33.0', widCm: '55.9' },
    { sl: 2, item: 'Quilted Long-Sleeve Tops', qty: '2', lenIn: '12', widIn: '10.5', lenCm: '30.5', widCm: '26.7' },
    { sl: 3, item: 'Quilted Pants', qty: '2', lenIn: '14', widIn: '12', lenCm: '35.6', widCm: '30.5' },
    { sl: 4, item: 'Hooded Blanket / Wrap', qty: '1', lenIn: '—', widIn: '—', lenCm: '—', widCm: '—' },
    { sl: 5, item: 'Baby Cap / Hat', qty: '1', lenIn: '5', widIn: '6', lenCm: '12.7', widCm: '15.2' },
    { sl: 6, item: 'Baby Bibs', qty: '2', lenIn: '5', widIn: '7', lenCm: '12.7', widCm: '17.8' },
    { sl: 7, item: 'Square Cloths / Handkerchiefs', qty: '7', lenIn: '—', widIn: '—', lenCm: '—', widCm: '—' },
    { sl: 8, item: 'Mittens', qty: '2 pieces (1 pair)', lenIn: '4', widIn: '3', lenCm: '10.2', widCm: '7.6' },
    { sl: 9, item: 'Booties / Foot Covers', qty: '2 pieces (1 pair)', lenIn: '4', widIn: '5.5', lenCm: '10.2', widCm: '14.0' },
    { sl: 10, item: 'Small Pillow Shown in Gallery', qty: '1', lenIn: '23', widIn: '29', lenCm: '58.4', widCm: '73.7' },
  ],
  careInstructions: [
    'Avoid harsh bleach.',
    'Dry naturally in the shade.',
    'Wash with similar colours.',
    'Use mild baby-friendly detergent.',
    'Gentle hand wash or machine wash on a delicate cycle, where permitted by the care label.',
  ],
  importantNotes:
    'Colors may appear slightly different depending on screen lighting. Measurements are approximate and may vary by ±1 inch/cm.',
  sizeGuide: [
    { sizeLabel: '59', approxWeight: '3.5–7 kg' },
  ],
};

async function main() {
  const cat = await prisma.category.findFirst({
    where: { slug: { in: ['gift-sets', 'newborn-essentials', 'newborn-clothing'] } },
  });
  if (!cat) {
    console.log('NO_CATEGORY');
    process.exit(0);
  }

  // Also set category-specific sizeGuide on Newborn/Gift Sets category if null
  if (!cat.sizeGuide) {
    await prisma.category.update({
      where: { id: cat.id },
      data: { sizeGuide: STRUCTURED_DETAILS.sizeGuide },
    });
  }

  const slug = 'quilted-20-piece-newborn-gift-set';
  const existing = await prisma.product.findUnique({ where: { slug } });
  if (existing) {
    await prisma.product.update({
      where: { id: existing.id },
      data: {
        details: STRUCTURED_DETAILS,
        internalNotes:
          'Owner Review Only: Advertised as 20 Pieces, but the itemized measurement table totals 21 individual pieces (1+2+2+1+1+2+7+2+2+1) depending on how pairs and pillow are counted. Verify packaging count before bulk promotion.',
      },
    });
    console.log('UPDATED_SAMPLE_GIFT_SET', existing.id);
    process.exit(0);
  }

  const created = await prisma.product.create({
    data: {
      name: '20-Piece Quilted Newborn Winter Gift Set',
      slug,
      description: STRUCTURED_DETAILS.overview,
      categoryId: cat.id,
      basePrice: 2850,
      retailDiscountPct: 14,
      wholesaleDiscountPct: 28,
      retailPrice: 2450,
      wholesalePrice: 2050,
      moq: 10,
      isActive: true,
      isFeatured: true,
      isNewArrival: true,
      isBestSeller: true,
      details: STRUCTURED_DETAILS,
      internalNotes:
        'Owner Review Only: Advertised as 20 Pieces, but the itemized measurement table totals 21 individual pieces (1+2+2+1+1+2+7+2+2+1) depending on how pairs and pillow are counted. Verify packaging count before bulk promotion.',
      images: {
        create: [
          { url: 'https://images.unsplash.com/photo-1555252333-9f8e92e65df9?w=800&auto=format&fit=crop&q=80', isPrimary: true },
          { url: 'https://images.unsplash.com/photo-1522771930-78848d9293e8?w=800&auto=format&fit=crop&q=80', isPrimary: false },
          { url: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=800&auto=format&fit=crop&q=80', isPrimary: false },
        ],
      },
      variants: {
        create: [
          { size: '59 (0-6M)', color: 'Cream Gold', stock: 18, sku: 'CM-NB20-CRM' },
          { size: '59 (0-6M)', color: 'Soft Blue', stock: 14, sku: 'CM-NB20-BLU' },
          { size: '59 (0-6M)', color: 'Blush Pink', stock: 12, sku: 'CM-NB20-PNK' },
        ],
      },
    },
  });

  console.log('CREATED_SAMPLE_GIFT_SET', created.id, created.slug);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
