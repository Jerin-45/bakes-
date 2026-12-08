/**
 * Seeds Cloud Firestore with The Sweet Fix – Home Bakes initial data:
 * - storeSettings/main
 * - counters/orders (starts at 1001 -> SF-1001)
 * - categories (brownies, blondies, assorted-boxes)
 * - deliveryZones
 * - offers (opening offers)
 * - 11 opening-offer products (TSF-001 through TSF-011) with unconfirmed fields left null
 *
 * Usage (with GOOGLE_APPLICATION_CREDENTIALS pointing to your service account JSON,
 * or after `gcloud auth application-default login`):
 *   node scripts/seedFirestore.mjs
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

initializeApp({ credential: applicationDefault() });
const db = getFirestore();
const now = new Date().toISOString();

async function seed() {
  await db.collection('storeSettings').doc('main').set(
    {
      storeName: 'The Sweet Fix – Home Bakes',
      tagline: 'Happiness in Every Bite.',
      contactEmail: 'hello@thesweetfix.bake',
      contactPhone: '',
      instagramHandle: '@the_sweet_fix_20',
      operatingHours: 'Tuesday – Sunday · 9:30 AM – 7:30 PM',
      announcementText:
        '15% Off Your First Assorted Brownie Box + Complimentary Wax-Sealed Note',
      announcementActive: true,
      acceptingOrders: true,
      deliveryEnabled: true,
      pickupEnabled: true,
      offlinePaymentEnabled: true,
      offlinePaymentLabel:
        'Offline Payment (Pay on Delivery / Studio Pickup — Test Mode)',
      dailyBakingCapacity: 30,
      preorderLeadDays: 1,
      maxPreorderDays: 14,
      availableTimeSlots: [
        '10:00 AM – 1:00 PM',
        '1:00 PM – 4:00 PM',
        '4:00 PM – 7:30 PM',
      ],
      updatedAt: now,
    },
    { merge: true }
  );

  const counterRef = db.collection('counters').doc('orders');
  const counterSnap = await counterRef.get();
  if (!counterSnap.exists) {
    await counterRef.set({ nextNumber: 1001 });
  }

  const categories = [
    {
      id: 'brownies',
      slug: 'brownies',
      name: 'Brownies',
      description: 'Rich small-batch fudge brownies from our opening-offer menu.',
      displayOrder: 1,
      isActive: true,
    },
    {
      id: 'blondies',
      slug: 'blondies',
      name: 'Blondies',
      description: 'Golden, chewy blondies baked in small home-kitchen batches.',
      displayOrder: 2,
      isActive: true,
    },
    {
      id: 'assorted-boxes',
      slug: 'assorted-boxes',
      name: 'Assorted Boxes',
      description: 'Curated gift boxes pairing our brownies and blondies.',
      displayOrder: 3,
      isActive: true,
    },
  ];

  for (const cat of categories) {
    await db.collection('categories').doc(cat.id).set({ ...cat, updatedAt: now }, { merge: true });
  }

  await db
    .collection('deliveryZones')
    .doc('studio-local-zone')
    .set(
      {
        name: 'Studio Pickup & Local Zone',
        postalCodes: [],
        deliveryFee: 0,
        minOrderAmount: 0,
        estimatedEta: 'Same-day / Next-day scheduled slot',
        isActive: true,
        updatedAt: now,
      },
      { merge: true }
    );

  const offers = [
    {
      id: 'opening-box-welcome',
      title: 'First Assorted Box Welcome',
      badgeText: 'Opening Offer · 15% Off',
      description:
        'Enjoy 15% off your very first assorted brownie box—crafted fresh to order from our home studio.',
      code: 'SWEETFIX15',
      offerKind: 'opening',
      discountType: 'percentage',
      discountValue: 15,
      minOrderAmount: 0,
      maxDiscountAmount: null,
      usageLimit: null,
      usedCount: 0,
      eligibleProductIds: [],
      freeDelivery: false,
      startsAt: null,
      endsAt: null,
      isActive: true,
      createdAt: now,
    },
    {
      id: 'wax-sealed-note-perk',
      title: 'Handwritten Wax-Sealed Tasting Card',
      badgeText: 'Complimentary Upgrade',
      description:
        'Every assorted gift box booked this month includes a complimentary linen tasting card and satin ribbon.',
      code: 'GIFTNOTE',
      offerKind: 'opening',
      discountType: 'perk',
      discountValue: 0,
      minOrderAmount: 0,
      maxDiscountAmount: null,
      usageLimit: null,
      usedCount: 0,
      eligibleProductIds: [],
      freeDelivery: false,
      startsAt: null,
      endsAt: null,
      isActive: true,
      createdAt: now,
    },
  ];

  for (const offer of offers) {
    await db.collection('offers').doc(offer.id).set(offer, { merge: true });
  }

  const products = [
    {
      sku: 'TSF-001',
      slug: 'classic-dark-chocolate-brownie',
      name: 'Classic Dark Chocolate Brownie',
      category: 'brownies',
      offerPrice: 200,
      stockQuantity: 12,
      isFeatured: true,
      images: ['/images/hero-brownies.jpg', '/images/fudge-brownies.jpg'],
      description:
        'Our signature small-batch Classic Dark Chocolate Brownie from the opening-offer menu, baked fresh for a rich chocolate crumb.',
      tags: ['Opening Offer', 'Bestseller'],
    },
    {
      sku: 'TSF-002',
      slug: 'double-chocolate-brownie',
      name: 'Double Chocolate Brownie',
      category: 'brownies',
      offerPrice: 250,
      stockQuantity: 10,
      isFeatured: true,
      images: ['/images/fudge-brownies.jpg', '/images/hero-brownies.jpg'],
      description:
        'Double Chocolate Brownie crafted with layered chocolate richness for deep, fudgy indulgence in every bite.',
      tags: ['Opening Offer', 'Signature'],
    },
    {
      sku: 'TSF-003',
      slug: 'triple-chocolate-brownie',
      name: 'Triple Chocolate Brownie',
      category: 'brownies',
      offerPrice: 280,
      stockQuantity: 8,
      isFeatured: true,
      images: ['/images/hero-brownies.jpg', '/images/fudge-brownies.jpg'],
      description:
        'Triple Chocolate Brownie featuring three layers of chocolate decadence, baked fresh in our home kitchen.',
      tags: ['Opening Offer', 'Bestseller'],
    },
    {
      sku: 'TSF-004',
      slug: 'nutty-brownie',
      name: 'Nutty Brownie',
      category: 'brownies',
      offerPrice: 250,
      stockQuantity: 10,
      isFeatured: false,
      images: ['/images/fudge-brownies.jpg', '/images/hero-brownies.jpg'],
      description:
        'Rich chocolate fudge brownie paired with crunchy roasted nuts for balanced texture and warmth.',
      tags: ['Opening Offer'],
    },
    {
      sku: 'TSF-005',
      slug: 'nutella-brownie',
      name: 'Nutella Brownie',
      category: 'brownies',
      offerPrice: 250,
      stockQuantity: 9,
      isFeatured: true,
      images: ['/images/hero-brownies.jpg', '/images/fudge-brownies.jpg'],
      description:
        'Fudgy chocolate brownie swirled with creamy hazelnut-cocoa Nutella goodness.',
      tags: ['Opening Offer', 'Bestseller'],
    },
    {
      sku: 'TSF-006',
      slug: 'lava-chocolate-brownie',
      name: 'Lava Chocolate Brownie',
      category: 'brownies',
      offerPrice: 300,
      stockQuantity: 6,
      isFeatured: true,
      images: ['/images/fudge-brownies.jpg', '/images/hero-brownies.jpg'],
      description:
        'Warm, ultra-rich Lava Chocolate Brownie with an irresistibly gooey chocolate centre.',
      tags: ['Opening Offer', 'Signature'],
    },
    {
      sku: 'TSF-007',
      slug: 'white-chocolate-blondie',
      name: 'White Chocolate Blondie',
      category: 'blondies',
      offerPrice: 250,
      stockQuantity: 10,
      isFeatured: false,
      images: ['/images/caramel-blondies.jpg', '/images/assorted-box.jpg'],
      description:
        'Golden, chewy White Chocolate Blondie with sweet caramelized notes and creamy white chocolate.',
      tags: ['Opening Offer'],
    },
    {
      sku: 'TSF-008',
      slug: 'chocolate-loaded-blondie',
      name: 'Chocolate Loaded Blondie',
      category: 'blondies',
      offerPrice: 280,
      stockQuantity: 8,
      isFeatured: true,
      images: ['/images/caramel-blondies.jpg', '/images/assorted-box.jpg'],
      description:
        'Soft golden blondie generously loaded with chocolate throughout for a decadent caramel-and-cocoa pairing.',
      tags: ['Opening Offer', 'Bestseller'],
    },
    {
      sku: 'TSF-009',
      slug: 'triple-chocolate-blondie',
      name: 'Triple Chocolate Blondie',
      category: 'blondies',
      offerPrice: 300,
      stockQuantity: 7,
      isFeatured: false,
      images: ['/images/caramel-blondies.jpg', '/images/assorted-box.jpg'],
      description:
        'Our indulgent Triple Chocolate Blondie combining buttery blondie texture with three chocolates.',
      tags: ['Opening Offer', 'Signature'],
    },
    {
      sku: 'TSF-010',
      slug: 'double-chocolate-blondie',
      name: 'Double Chocolate Blondie',
      category: 'blondies',
      offerPrice: 250,
      stockQuantity: 10,
      isFeatured: false,
      images: ['/images/caramel-blondies.jpg', '/images/assorted-box.jpg'],
      description:
        'Golden blondie baked with a double chocolate twist—chewy edges and a rich, velvety centre.',
      tags: ['Opening Offer'],
    },
    {
      sku: 'TSF-011',
      slug: 'assorted-brownie-box',
      name: 'Assorted Brownie Box',
      category: 'assorted-boxes',
      offerPrice: 280,
      stockQuantity: 10,
      isFeatured: true,
      images: ['/images/assorted-box.jpg', '/images/hero-brownies.jpg'],
      description:
        'Curated Assorted Brownie Box bringing together house-favourite brownies and blondies in one gift-ready box.',
      tags: ['Opening Offer', 'Bestseller', 'Signature'],
    },
  ];

  for (const prod of products) {
    const docId = prod.sku.toLowerCase();
    await db
      .collection('products')
      .doc(docId)
      .set(
        {
          ...prod,
          ingredients: null,
          allergens: null,
          weight: null,
          portionSize: null,
          originalPrice: null,
          isAvailable: true,
          isActive: true,
          isArchived: false,
          isTemporaryImage: true,
          preparationTime: null,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true }
      );

    await db
      .collection('productCosts')
      .doc(docId)
      .set(
        {
          productId: docId,
          sku: prod.sku,
          productionCost: null,
          updatedAt: now,
        },
        { merge: true }
      );
  }

  console.log('Seeded The Sweet Fix Firestore collections successfully.');
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
