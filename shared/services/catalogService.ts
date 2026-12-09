import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type UpdateData,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { requireFirestore, requireStorage } from '@shared/lib/firebase';
import { validateProductImageFile } from '@shared/lib/validation';
import type { DietaryTag, Product, ProductCategory } from '@shared/types';

export interface ProductAdminCreateInput {
  sku: string;
  name: string;
  category: ProductCategory;
  description: string;
  offerPrice: number;
  originalPrice?: number | null;
  productionCost?: number | null;
  stockQuantity: number;
  isAvailable: boolean;
  isFeatured: boolean;
  ingredients?: string | null;
  allergens?: string | null;
  weight?: string | null;
  portionSize?: string | null;
  preparationTime?: string | null;
  images?: string[];
  isTemporaryImage?: boolean;
  tags?: DietaryTag[];
}

export type ProductAdminUpdateInput = Partial<ProductAdminCreateInput>;

function slugifyName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeProductionCost(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function mapDocToProduct(
  id: string,
  data: Record<string, unknown>,
  productionCost: number | null = null
): Product {
  const images = Array.isArray(data.images)
    ? data.images.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];

  return {
    id: String(data.sku ?? id),
    dbId: id,
    slug: String(data.slug ?? id),
    name: String(data.name ?? ''),
    images: images.length > 0 ? images : ['/images/hero-brownies.jpg'],
    isTemporaryImage: Boolean(data.isTemporaryImage ?? images.length === 0),
    description: String(data.description ?? ''),
    category: (data.category as ProductCategory) || 'brownies',
    ingredients: typeof data.ingredients === 'string' ? data.ingredients : '',
    allergens: typeof data.allergens === 'string' ? data.allergens : '',
    weight: typeof data.weight === 'string' ? data.weight : '',
    portionSize: typeof data.portionSize === 'string' ? data.portionSize : '',
    originalPrice:
      data.originalPrice !== null && data.originalPrice !== undefined
        ? Number(data.originalPrice)
        : Number(data.offerPrice ?? 0),
    offerPrice: Number(data.offerPrice ?? 0),
    productionCost,
    stockQuantity: Number(data.stockQuantity ?? 0),
    isAvailable: Boolean(data.isAvailable ?? true),
    preparationTime: typeof data.preparationTime === 'string' ? data.preparationTime : '24 hrs',
    isFeatured: Boolean(data.isFeatured ?? false),
    isActive: Boolean(data.isActive ?? true),
    isArchived: Boolean(data.isArchived ?? false),
    tags: Array.isArray(data.tags) ? (data.tags as DietaryTag[]) : [],
  };
}

/**
 * Public storefront query: reads only the public products collection.
 * Confidential production costs are never fetched or exposed to customers.
 */
export async function fetchActiveProducts(): Promise<Product[]> {
  const db = requireFirestore();
  const q = query(collection(db, 'products'), where('isActive', '==', true));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => mapDocToProduct(d.id, d.data() as Record<string, unknown>, null))
    .filter((p) => !p.isArchived)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Admin catalog query: merges public product docs with confidential production
 * costs stored in the admin-only `productCosts` collection.
 */
export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const db = requireFirestore();
  const [productsSnap, costsSnap] = await Promise.all([
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'productCosts')),
  ]);

  const costMap = new Map<string, number | null>();
  for (const cDoc of costsSnap.docs) {
    costMap.set(cDoc.id, normalizeProductionCost(cDoc.data().productionCost));
  }

  return productsSnap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      const cost = costMap.has(d.id)
        ? (costMap.get(d.id) ?? null)
        : normalizeProductionCost(data.productionCost);
      return mapDocToProduct(d.id, data, cost);
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

export async function fetchProductBySlug(slug: string): Promise<Product | null> {
  const db = requireFirestore();
  const q = query(collection(db, 'products'), where('slug', '==', slug));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const first = snap.docs[0];
  const product = mapDocToProduct(first.id, first.data() as Record<string, unknown>, null);
  if (!product.isActive || product.isArchived) return null;
  return product;
}

export async function uploadProductImages(folderKey: string, files: File[]): Promise<string[]> {
  if (files.length === 0) return [];
  for (const file of files) {
    const err = validateProductImageFile(file);
    if (err) {
      throw new Error(err);
    }
  }

  const storage = requireStorage();
  const safeFolder = folderKey.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || 'product';
  const uploadedUrls: string[] = [];

  for (const file of files) {
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
    const storagePath = `product-images/${safeFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${cleanName}`;
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, file, {
      contentType: file.type,
    });
    const url = await getDownloadURL(storageRef);
    uploadedUrls.push(url);
  }

  return uploadedUrls;
}

export async function createProductAdmin(input: ProductAdminCreateInput): Promise<Product> {
  const db = requireFirestore();
  const cleanSku = input.sku.trim().toUpperCase();
  const cleanName = input.name.trim();
  const docId = slugifyName(cleanSku) || `prod-${Date.now()}`;
  const existing = await getDoc(doc(db, 'products', docId));
  if (existing.exists()) {
    throw new Error(`A product with SKU "${cleanSku}" already exists.`);
  }

  const baseSlug = slugifyName(cleanName) || docId;
  const slugQuery = await getDocs(query(collection(db, 'products'), where('slug', '==', baseSlug)));
  const uniqueSlug = slugQuery.empty ? baseSlug : `${baseSlug}-${Date.now().toString().slice(-4)}`;

  const nowIso = new Date().toISOString();
  const images =
    input.images && input.images.length > 0 ? input.images : ['/images/hero-brownies.jpg'];

  // Public product payload omits confidential productionCost
  const payload = {
    sku: cleanSku,
    slug: uniqueSlug,
    name: cleanName,
    category: input.category,
    description: input.description.trim(),
    ingredients: input.ingredients?.trim() || '',
    allergens: input.allergens?.trim() || '',
    weight: input.weight?.trim() || '',
    portionSize: input.portionSize?.trim() || '',
    originalPrice:
      input.originalPrice !== undefined && input.originalPrice !== null
        ? Number(input.originalPrice)
        : Number(input.offerPrice),
    offerPrice: Number(input.offerPrice),
    stockQuantity: Math.max(0, Math.floor(Number(input.stockQuantity))),
    isAvailable: Boolean(input.isAvailable),
    preparationTime: input.preparationTime?.trim() || '24 hrs',
    isFeatured: Boolean(input.isFeatured),
    isActive: true,
    isArchived: false,
    images,
    isTemporaryImage: Boolean(input.isTemporaryImage ?? images[0]?.startsWith('/images/')),
    tags: input.tags ?? [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const productionCost = normalizeProductionCost(input.productionCost);

  await Promise.all([
    setDoc(doc(db, 'products', docId), payload),
    setDoc(doc(db, 'productCosts', docId), {
      productId: docId,
      sku: cleanSku,
      productionCost,
      updatedAt: nowIso,
    }),
  ]);

  return mapDocToProduct(docId, payload, productionCost);
}

export async function updateProductAdmin(
  dbId: string,
  updates: ProductAdminUpdateInput
): Promise<Product> {
  const db = requireFirestore();
  const refDoc = doc(db, 'products', dbId);
  const costRef = doc(db, 'productCosts', dbId);
  const currentSnap = await getDoc(refDoc);
  if (!currentSnap.exists()) {
    throw new Error('Product record was not found in Firestore.');
  }

  const nowIso = new Date().toISOString();
  const patch: UpdateData<DocumentData> = {
    updatedAt: nowIso,
  };

  if (updates.sku !== undefined) patch.sku = updates.sku.trim().toUpperCase();
  if (updates.name !== undefined) patch.name = updates.name.trim();
  if (updates.category !== undefined) patch.category = updates.category;
  if (updates.description !== undefined) patch.description = updates.description.trim();
  if (updates.offerPrice !== undefined) patch.offerPrice = Number(updates.offerPrice);
  if (updates.originalPrice !== undefined) {
    patch.originalPrice =
      updates.originalPrice === null ? null : Number(updates.originalPrice);
  }
  if (updates.stockQuantity !== undefined) {
    patch.stockQuantity = Math.max(0, Math.floor(Number(updates.stockQuantity)));
  }
  if (updates.isAvailable !== undefined) patch.isAvailable = Boolean(updates.isAvailable);
  if (updates.isFeatured !== undefined) patch.isFeatured = Boolean(updates.isFeatured);
  if (updates.ingredients !== undefined) patch.ingredients = updates.ingredients?.trim() || '';
  if (updates.allergens !== undefined) patch.allergens = updates.allergens?.trim() || '';
  if (updates.weight !== undefined) patch.weight = updates.weight?.trim() || '';
  if (updates.portionSize !== undefined) patch.portionSize = updates.portionSize?.trim() || '';
  if (updates.preparationTime !== undefined) {
    patch.preparationTime = updates.preparationTime?.trim() || '24 hrs';
  }
  if (updates.images !== undefined) patch.images = updates.images;
  if (updates.isTemporaryImage !== undefined) {
    patch.isTemporaryImage = Boolean(updates.isTemporaryImage);
  }
  if (updates.tags !== undefined) patch.tags = updates.tags;

  // Strip any legacy confidential productionCost field from the public product doc
  if ('productionCost' in currentSnap.data()) {
    patch.productionCost = deleteField();
  }

  const writeOps: Array<Promise<unknown>> = [updateDoc(refDoc, patch)];

  if (updates.productionCost !== undefined || updates.sku !== undefined) {
    const costPatch: Record<string, unknown> = {
      productId: dbId,
      sku: updates.sku !== undefined ? updates.sku.trim().toUpperCase() : currentSnap.data().sku,
      updatedAt: nowIso,
    };
    if (updates.productionCost !== undefined) {
      costPatch.productionCost = normalizeProductionCost(updates.productionCost);
    }
    writeOps.push(setDoc(costRef, costPatch, { merge: true }));
  }

  await Promise.all(writeOps);

  const [updatedSnap, costSnap] = await Promise.all([getDoc(refDoc), getDoc(costRef)]);
  const resolvedCost = costSnap.exists()
    ? normalizeProductionCost(costSnap.data().productionCost)
    : null;

  return mapDocToProduct(
    updatedSnap.id,
    updatedSnap.data() as Record<string, unknown>,
    resolvedCost
  );
}

export async function archiveProductAdmin(dbId: string, isArchived: boolean): Promise<Product> {
  const db = requireFirestore();
  const refDoc = doc(db, 'products', dbId);
  const costRef = doc(db, 'productCosts', dbId);
  const patch: UpdateData<DocumentData> = {
    isArchived,
    isActive: !isArchived,
    isAvailable: isArchived ? false : true,
    updatedAt: new Date().toISOString(),
  };

  if (isArchived) {
    patch.isFeatured = false;
  }

  await updateDoc(refDoc, patch);
  const [updatedSnap, costSnap] = await Promise.all([getDoc(refDoc), getDoc(costRef)]);
  if (!updatedSnap.exists()) {
    throw new Error('Product record was not found.');
  }

  const resolvedCost = costSnap.exists()
    ? normalizeProductionCost(costSnap.data().productionCost)
    : null;

  return mapDocToProduct(
    updatedSnap.id,
    updatedSnap.data() as Record<string, unknown>,
    resolvedCost
  );
}

export async function deleteProductSafelyAdmin(dbId: string): Promise<'archived' | 'deleted'> {
  const db = requireFirestore();
  const ordersSnap = await getDocs(collection(db, 'orders'));

  const hasHistoricalOrders = ordersSnap.docs.some((orderDoc) => {
    const data = orderDoc.data();
    const items = Array.isArray(data.items) ? data.items : [];
    return items.some((item: { productId?: string }) => item?.productId === dbId);
  });

  if (hasHistoricalOrders) {
    await archiveProductAdmin(dbId, true);
    return 'archived';
  }

  await Promise.all([
    deleteDoc(doc(db, 'products', dbId)),
    deleteDoc(doc(db, 'productCosts', dbId)),
  ]);
  return 'deleted';
}
