import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { requireFirestore, requireFunctions } from '@shared/lib/firebase';
import type { CanonicalOrderStatus } from '@shared/lib/orderStatus';
import { fetchAllProductsAdmin } from '@shared/services/catalogService';
import type { CustomerOrderItem, OrderHistoryEntry } from '@shared/services/checkoutService';
import type { Product } from '@shared/types';

export interface AdminOrderRecord {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  whatsappNumber: string | null;
  fulfillmentType: 'delivery' | 'pickup';
  deliveryAddressSummary: string | null;
  preferredDeliveryDate: string | null;
  deliveryTimeSlot: string | null;
  status: CanonicalOrderStatus;
  paymentMethod: string;
  paymentStatus: string;
  refundStatus: string;
  refundAmount: number;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  appliedCouponCode: string | null;
  customerNote: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  invoiceStoragePath: string | null;
  createdAt: string;
  items: CustomerOrderItem[];
  history: OrderHistoryEntry[];
}

export interface SalesChartPoint {
  label: string;
  revenue: number;
  orders: number;
}

export interface BestsellingProductMetric {
  productName: string;
  unitsSold: number;
  revenue: number;
}

export interface AdminDashboardMetrics {
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  productsSold: number;
  totalCustomers: number;
  recentOrders: AdminOrderRecord[];
  bestsellingProducts: BestsellingProductMetric[];
  lowStockProducts: Product[];
  dailySales: SalesChartPoint[];
  monthlySales: SalesChartPoint[];
}

export type AdminOfferKind =
  | 'opening'
  | 'festival'
  | 'product_discount'
  | 'min_order'
  | 'free_delivery'
  | 'general';

export type AdminCouponKind =
  | 'coupon'
  | 'opening'
  | 'festival'
  | 'product_discount'
  | 'min_order'
  | 'free_delivery';

export interface AdminOfferRecord {
  id: string;
  title: string;
  badgeText: string;
  description: string;
  code: string | null;
  offerKind: AdminOfferKind;
  discountType: 'percentage' | 'fixed' | 'free_delivery' | 'perk';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usedCount: number;
  eligibleProductIds: string[];
  freeDelivery: boolean;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AdminCouponRecord {
  id: string;
  code: string;
  description: string | null;
  offerKind: AdminCouponKind;
  discountType: 'percentage' | 'fixed' | 'free_delivery';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  usedCount: number;
  eligibleProductIds: string[];
  freeDelivery: boolean;
  validFrom: string | null;
  validUntil: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface AdminCustomerRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'admin';
  ordersCount: number;
  totalSpent: number;
  joinedAt: string;
}

export interface AdminExpenseRecord {
  id: string;
  title: string;
  category: string;
  amount: number;
  incurredOn: string;
  vendor: string | null;
  notes: string | null;
  createdAt: string;
}

export interface StoreSettingsRecord {
  storeName: string;
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  instagramHandle: string;
  dailyBakingCapacity: number;
  preorderLeadDays: number;
  maxPreorderDays: number;
  availableTimeSlots: string[];
  operatingHours: string;
  offlinePaymentLabel: string;
  announcementText: string;
  acceptingOrders: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  offlinePaymentEnabled: boolean;
  announcementActive: boolean;
}

export interface AdminDeliveryZoneRecord {
  id: string;
  name: string;
  postalCodes: string[];
  deliveryFee: number;
  minOrderAmount: number;
  estimatedEta: string;
  isActive: boolean;
}

const DEFAULT_STORE_SETTINGS: StoreSettingsRecord = {
  storeName: 'The Sweet Fix – Home Bakes',
  tagline: 'Happiness in Every Bite.',
  contactEmail: 'hello@thesweetfix.in',
  contactPhone: '+91 98765 43210',
  instagramHandle: '@thesweetfix.homebakes',
  dailyBakingCapacity: 30,
  preorderLeadDays: 1,
  maxPreorderDays: 14,
  availableTimeSlots: ['10:00 AM - 1:00 PM', '2:00 PM - 5:00 PM', '5:30 PM - 8:30 PM'],
  operatingHours: 'Wed - Sun · 10:00 AM – 7:00 PM',
  offlinePaymentLabel: 'Pay on Delivery / Pickup (Test Mode)',
  announcementText:
    'Opening Offer Live: Small-batch Belgian brownies & blondies baked fresh daily.',
  acceptingOrders: true,
  deliveryEnabled: true,
  pickupEnabled: true,
  offlinePaymentEnabled: true,
  announcementActive: true,
};

export function mapOrderDocToAdminRecord(
  id: string,
  row: Record<string, unknown>
): AdminOrderRecord {
  const addressParts = [
    row.doorNumber,
    row.streetName,
    row.area,
    row.city,
    row.state,
    row.postalCode,
    row.landmark ? `Landmark: ${String(row.landmark)}` : null,
  ]
    .filter((part): part is string => typeof part === 'string' && part.trim().length > 0);

  const rawItems = Array.isArray(row.items) ? row.items : [];
  const rawHistory = Array.isArray(row.statusHistory) ? row.statusHistory : [];

  return {
    id,
    orderNumber: String(row.orderNumber ?? id),
    userId: typeof row.userId === 'string' ? row.userId : null,
    customerName: String(row.customerName ?? ''),
    customerEmail: String(row.customerEmail ?? ''),
    customerPhone: typeof row.customerPhone === 'string' ? row.customerPhone : null,
    whatsappNumber: typeof row.whatsappNumber === 'string' ? row.whatsappNumber : null,
    fulfillmentType: row.fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
    deliveryAddressSummary: addressParts.length > 0 ? addressParts.join(', ') : null,
    preferredDeliveryDate:
      typeof row.preferredDeliveryDate === 'string' ? row.preferredDeliveryDate : null,
    deliveryTimeSlot:
      typeof row.deliveryTimeSlot === 'string' ? row.deliveryTimeSlot : null,
    status: (row.status as CanonicalOrderStatus) ?? 'order_placed',
    paymentMethod: String(row.paymentMethod ?? 'offline_test'),
    paymentStatus: String(row.paymentStatus ?? 'pending'),
    refundStatus: String(row.refundStatus ?? 'none'),
    refundAmount: Number(row.refundAmount ?? 0),
    subtotal: Number(row.subtotal ?? 0),
    discountAmount: Number(row.discountAmount ?? 0),
    deliveryFee: Number(row.deliveryFee ?? 0),
    totalAmount: Number(row.totalAmount ?? 0),
    appliedCouponCode:
      typeof row.appliedCouponCode === 'string' ? row.appliedCouponCode : null,
    customerNote: typeof row.customerNote === 'string' ? row.customerNote : null,
    cancellationReason:
      typeof row.cancellationReason === 'string' ? row.cancellationReason : null,
    cancelledAt: typeof row.cancelledAt === 'string' ? row.cancelledAt : null,
    invoiceStoragePath:
      typeof row.invoiceStoragePath === 'string' ? row.invoiceStoragePath : null,
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : new Date().toISOString(),
    items: rawItems.map((it: Record<string, unknown>, idx) => ({
      id: String(it.id ?? `${id}-item-${idx}`),
      productId: typeof it.productId === 'string' ? it.productId : null,
      productName: String(it.productName ?? 'Bake'),
      unitPrice: Number(it.unitPrice ?? 0),
      quantity: Number(it.quantity ?? 0),
      lineTotal: Number(it.lineTotal ?? 0),
    })),
    history: rawHistory
      .map((h: Record<string, unknown>, idx) => ({
        id: String(h.id ?? `${id}-hist-${idx}`),
        status: (h.status as CanonicalOrderStatus) ?? 'order_placed',
        note: typeof h.note === 'string' ? h.note : null,
        createdAt: typeof h.createdAt === 'string' ? h.createdAt : new Date().toISOString(),
      }))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
  };
}

export async function fetchAdminOrders(): Promise<AdminOrderRecord[]> {
  const db = requireFirestore();
  const snap = await getDocs(collection(db, 'orders'));
  return snap.docs
    .map((d) => mapOrderDocToAdminRecord(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function updateAdminOrderStatus(
  orderId: string,
  newStatus: CanonicalOrderStatus,
  note?: string,
  cancellationReason?: string
): Promise<void> {
  const functions = requireFunctions();
  const callable = httpsCallable<
    {
      orderId: string;
      newStatus: CanonicalOrderStatus;
      note: string | null;
      cancellationReason: string | null;
    },
    unknown
  >(functions, 'adminUpdateOrderStatus');

  await callable({
    orderId,
    newStatus,
    note: note?.trim() || null,
    cancellationReason: cancellationReason?.trim() || null,
  });
}

export async function fetchAdminExpenses(): Promise<AdminExpenseRecord[]> {
  const db = requireFirestore();
  const snap = await getDocs(collection(db, 'expenses'));
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        category: String(data.category ?? 'General'),
        amount: Number(data.amount ?? 0),
        incurredOn: String(data.incurredOn ?? new Date().toISOString().slice(0, 10)),
        vendor: typeof data.vendor === 'string' ? data.vendor : null,
        notes: typeof data.notes === 'string' ? data.notes : null,
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
      };
    })
    .sort((a, b) => b.incurredOn.localeCompare(a.incurredOn));
}

export async function createAdminExpense(input: {
  title: string;
  category: string;
  amount: number;
  incurredOn: string;
  vendor?: string;
  notes?: string;
}): Promise<void> {
  const db = requireFirestore();
  await addDoc(collection(db, 'expenses'), {
    title: input.title.trim(),
    category: input.category.trim(),
    amount: Math.max(0, Number(input.amount) || 0),
    incurredOn: input.incurredOn,
    vendor: input.vendor?.trim() || null,
    notes: input.notes?.trim() || null,
    createdAt: new Date().toISOString(),
  });
}

export async function deleteAdminExpense(expenseId: string): Promise<void> {
  const db = requireFirestore();
  await deleteDoc(doc(db, 'expenses', expenseId));
}

export async function fetchAdminCustomers(): Promise<AdminCustomerRecord[]> {
  const db = requireFirestore();
  const [usersSnap, ordersSnap] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'orders')),
  ]);

  const statsMap = new Map<string, { ordersCount: number; totalSpent: number }>();
  for (const orderDoc of ordersSnap.docs) {
    const o = orderDoc.data();
    if (!o.userId || o.status === 'cancelled') continue;
    const uid = String(o.userId);
    const prev = statsMap.get(uid) ?? { ordersCount: 0, totalSpent: 0 };
    statsMap.set(uid, {
      ordersCount: prev.ordersCount + 1,
      totalSpent: prev.totalSpent + Number(o.totalAmount ?? 0),
    });
  }

  return usersSnap.docs
    .map((uDoc) => {
      const data = uDoc.data();
      const stats = statsMap.get(uDoc.id) ?? { ordersCount: 0, totalSpent: 0 };
      return {
        id: uDoc.id,
        fullName: String(data.fullName ?? 'Guest Customer'),
        email: String(data.email ?? ''),
        phone: typeof data.phone === 'string' ? data.phone : null,
        role: (data.role === 'admin' ? 'admin' : 'customer') as 'customer' | 'admin',
        ordersCount: stats.ordersCount,
        totalSpent: stats.totalSpent,
        joinedAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
      };
    })
    .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime());
}

export async function fetchAdminDashboardData(): Promise<AdminDashboardMetrics> {
  const [orders, expenses, customers, products] = await Promise.all([
    fetchAdminOrders(),
    fetchAdminExpenses(),
    fetchAdminCustomers(),
    fetchAllProductsAdmin(),
  ]);

  const nonCancelled = orders.filter((o) => o.status !== 'cancelled');
  const pendingOrders = orders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'cancelled'
  ).length;
  const completedOrders = orders.filter((o) => o.status === 'delivered').length;
  const cancelledOrders = orders.filter((o) => o.status === 'cancelled').length;

  const totalRevenue = nonCancelled.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netProfit = totalRevenue - totalExpenses;

  let productsSold = 0;
  const productAgg = new Map<string, BestsellingProductMetric>();
  for (const order of nonCancelled) {
    for (const item of order.items) {
      productsSold += item.quantity;
      const existing = productAgg.get(item.productName) ?? {
        productName: item.productName,
        unitsSold: 0,
        revenue: 0,
      };
      existing.unitsSold += item.quantity;
      existing.revenue += item.lineTotal;
      productAgg.set(item.productName, existing);
    }
  }

  const bestsellingProducts = Array.from(productAgg.values())
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 5);

  const lowStockProducts = products.filter(
    (p) => !p.isArchived && (p.stockQuantity <= 5 || !p.isAvailable)
  );

  // Daily sales (last 7 days)
  const dailySales: SalesChartPoint[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const isoDay = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
    const dayOrders = nonCancelled.filter((o) => o.createdAt.slice(0, 10) === isoDay);
    dailySales.push({
      label,
      revenue: dayOrders.reduce((s, o) => s + o.totalAmount, 0),
      orders: dayOrders.length,
    });
  }

  // Monthly sales (last 6 months)
  const monthlySales: SalesChartPoint[] = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date();
    d.setMonth(d.getMonth() - i, 1);
    const ym = d.toISOString().slice(0, 7);
    const label = d.toLocaleDateString('en-IN', { month: 'short' });
    const monthOrders = nonCancelled.filter((o) => o.createdAt.slice(0, 7) === ym);
    monthlySales.push({
      label,
      revenue: monthOrders.reduce((s, o) => s + o.totalAmount, 0),
      orders: monthOrders.length,
    });
  }

  return {
    totalOrders: orders.length,
    pendingOrders,
    completedOrders,
    cancelledOrders,
    totalRevenue,
    totalExpenses,
    netProfit,
    productsSold,
    totalCustomers: customers.filter((c) => c.role === 'customer').length,
    recentOrders: orders.slice(0, 6),
    bestsellingProducts,
    lowStockProducts,
    dailySales,
    monthlySales,
  };
}

export async function fetchAdminOffers(): Promise<AdminOfferRecord[]> {
  const db = requireFirestore();
  const snap = await getDocs(collection(db, 'offers'));
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        badgeText: String(data.badgeText ?? ''),
        description: String(data.description ?? ''),
        code: typeof data.code === 'string' ? data.code : null,
        offerKind: (data.offerKind as AdminOfferKind) ?? 'general',
        discountType:
          (data.discountType as AdminOfferRecord['discountType']) ?? 'percentage',
        discountValue: Number(data.discountValue ?? 0),
        minOrderAmount: Number(data.minOrderAmount ?? 0),
        maxDiscountAmount:
          data.maxDiscountAmount !== null && data.maxDiscountAmount !== undefined
            ? Number(data.maxDiscountAmount)
            : null,
        usageLimit:
          data.usageLimit !== null && data.usageLimit !== undefined
            ? Number(data.usageLimit)
            : null,
        usedCount: Number(data.usedCount ?? 0),
        eligibleProductIds: Array.isArray(data.eligibleProductIds)
          ? (data.eligibleProductIds as string[])
          : [],
        freeDelivery: Boolean(data.freeDelivery ?? false),
        startsAt: typeof data.startsAt === 'string' ? data.startsAt : null,
        endsAt: typeof data.endsAt === 'string' ? data.endsAt : null,
        isActive: Boolean(data.isActive ?? true),
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function createAdminOffer(
  input: Omit<AdminOfferRecord, 'id' | 'usedCount' | 'createdAt'>
): Promise<void> {
  const db = requireFirestore();
  const nowIso = new Date().toISOString();
  await addDoc(collection(db, 'offers'), {
    ...input,
    title: input.title.trim(),
    badgeText: input.badgeText.trim(),
    description: input.description.trim(),
    code: input.code ? input.code.trim().toUpperCase() : null,
    usedCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

export async function updateAdminOffer(
  id: string,
  input: Partial<Omit<AdminOfferRecord, 'id' | 'usedCount' | 'createdAt'>>
): Promise<void> {
  const db = requireFirestore();
  await updateDoc(doc(db, 'offers', id), {
    ...input,
    ...(input.code !== undefined
      ? { code: input.code ? input.code.trim().toUpperCase() : null }
      : {}),
    updatedAt: new Date().toISOString(),
  });
}

export async function toggleAdminOffer(id: string, isActive: boolean): Promise<void> {
  const db = requireFirestore();
  await updateDoc(doc(db, 'offers', id), {
    isActive,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteAdminOffer(id: string): Promise<void> {
  const db = requireFirestore();
  await deleteDoc(doc(db, 'offers', id));
}

export async function fetchAdminCoupons(): Promise<AdminCouponRecord[]> {
  const db = requireFirestore();
  const snap = await getDocs(collection(db, 'coupons'));
  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        code: String(data.code ?? d.id),
        description: typeof data.description === 'string' ? data.description : null,
        offerKind: (data.offerKind as AdminCouponKind) ?? 'coupon',
        discountType:
          (data.discountType as AdminCouponRecord['discountType']) ?? 'percentage',
        discountValue: Number(data.discountValue ?? 0),
        minOrderAmount: Number(data.minOrderAmount ?? 0),
        maxDiscountAmount:
          data.maxDiscountAmount !== null && data.maxDiscountAmount !== undefined
            ? Number(data.maxDiscountAmount)
            : null,
        usageLimit:
          data.usageLimit !== null && data.usageLimit !== undefined
            ? Number(data.usageLimit)
            : null,
        usedCount: Number(data.usedCount ?? 0),
        eligibleProductIds: Array.isArray(data.eligibleProductIds)
          ? (data.eligibleProductIds as string[])
          : [],
        freeDelivery: Boolean(data.freeDelivery ?? false),
        validFrom: typeof data.validFrom === 'string' ? data.validFrom : null,
        validUntil: typeof data.validUntil === 'string' ? data.validUntil : null,
        isActive: Boolean(data.isActive ?? true),
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
      };
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function createAdminCoupon(
  input: Omit<AdminCouponRecord, 'id' | 'usedCount' | 'createdAt'>
): Promise<void> {
  const db = requireFirestore();
  const nowIso = new Date().toISOString();
  const cleanCode = input.code.trim().toUpperCase();
  await addDoc(collection(db, 'coupons'), {
    ...input,
    code: cleanCode,
    usedCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
}

export async function updateAdminCoupon(
  id: string,
  input: Partial<Omit<AdminCouponRecord, 'id' | 'usedCount' | 'createdAt'>>
): Promise<void> {
  const db = requireFirestore();
  await updateDoc(doc(db, 'coupons', id), {
    ...input,
    ...(input.code !== undefined ? { code: input.code.trim().toUpperCase() } : {}),
    updatedAt: new Date().toISOString(),
  });
}

export async function toggleAdminCoupon(id: string, isActive: boolean): Promise<void> {
  const db = requireFirestore();
  await updateDoc(doc(db, 'coupons', id), {
    isActive,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteAdminCoupon(id: string): Promise<void> {
  const db = requireFirestore();
  await deleteDoc(doc(db, 'coupons', id));
}

export async function fetchStoreSettings(): Promise<StoreSettingsRecord> {
  const db = requireFirestore();
  const snap = await getDoc(doc(db, 'storeSettings', 'main'));
  if (!snap.exists()) {
    return DEFAULT_STORE_SETTINGS;
  }

  const data = snap.data();
  const slots = Array.isArray(data.availableTimeSlots)
    ? data.availableTimeSlots.map((s) => String(s)).filter(Boolean)
    : DEFAULT_STORE_SETTINGS.availableTimeSlots;

  return {
    storeName: String(data.storeName ?? DEFAULT_STORE_SETTINGS.storeName),
    tagline: String(data.tagline ?? DEFAULT_STORE_SETTINGS.tagline),
    contactEmail: String(data.contactEmail ?? DEFAULT_STORE_SETTINGS.contactEmail),
    contactPhone: String(data.contactPhone ?? DEFAULT_STORE_SETTINGS.contactPhone),
    instagramHandle: String(
      data.instagramHandle ?? DEFAULT_STORE_SETTINGS.instagramHandle
    ),
    dailyBakingCapacity: Number(
      data.dailyBakingCapacity ?? DEFAULT_STORE_SETTINGS.dailyBakingCapacity
    ),
    preorderLeadDays: Number(
      data.preorderLeadDays ?? DEFAULT_STORE_SETTINGS.preorderLeadDays
    ),
    maxPreorderDays: Number(
      data.maxPreorderDays ?? DEFAULT_STORE_SETTINGS.maxPreorderDays
    ),
    availableTimeSlots: slots.length > 0 ? slots : DEFAULT_STORE_SETTINGS.availableTimeSlots,
    operatingHours: String(data.operatingHours ?? DEFAULT_STORE_SETTINGS.operatingHours),
    offlinePaymentLabel: String(
      data.offlinePaymentLabel ?? DEFAULT_STORE_SETTINGS.offlinePaymentLabel
    ),
    announcementText: String(
      data.announcementText ?? DEFAULT_STORE_SETTINGS.announcementText
    ),
    acceptingOrders: Boolean(data.acceptingOrders ?? true),
    deliveryEnabled: Boolean(data.deliveryEnabled ?? true),
    pickupEnabled: Boolean(data.pickupEnabled ?? true),
    offlinePaymentEnabled: Boolean(data.offlinePaymentEnabled ?? true),
    announcementActive: Boolean(data.announcementActive ?? true),
  };
}

export async function updateStoreSettings(settings: StoreSettingsRecord): Promise<void> {
  const db = requireFirestore();
  await setDoc(
    doc(db, 'storeSettings', 'main'),
    {
      ...settings,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function fetchAdminDeliveryZones(): Promise<AdminDeliveryZoneRecord[]> {
  const db = requireFirestore();
  const snap = await getDocs(collection(db, 'deliveryZones'));
  return snap.docs
    .map((d) => {
      const z = d.data();
      return {
        id: d.id,
        name: String(z.name ?? ''),
        postalCodes: Array.isArray(z.postalCodes) ? (z.postalCodes as string[]) : [],
        deliveryFee: Number(z.deliveryFee ?? 0),
        minOrderAmount: Number(z.minOrderAmount ?? 0),
        estimatedEta: String(z.estimatedEta ?? ''),
        isActive: Boolean(z.isActive ?? true),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createAdminDeliveryZone(input: {
  name: string;
  postalCodes: string[];
  deliveryFee: number;
  minOrderAmount: number;
  estimatedEta: string;
}): Promise<void> {
  const db = requireFirestore();
  await addDoc(collection(db, 'deliveryZones'), {
    name: input.name.trim(),
    postalCodes: input.postalCodes,
    deliveryFee: Math.max(0, Number(input.deliveryFee) || 0),
    minOrderAmount: Math.max(0, Number(input.minOrderAmount) || 0),
    estimatedEta: input.estimatedEta.trim(),
    isActive: true,
    createdAt: new Date().toISOString(),
  });
}

export async function toggleAdminDeliveryZone(id: string, isActive: boolean): Promise<void> {
  const db = requireFirestore();
  await updateDoc(doc(db, 'deliveryZones', id), { isActive });
}

export async function deleteAdminDeliveryZone(id: string): Promise<void> {
  const db = requireFirestore();
  await deleteDoc(doc(db, 'deliveryZones', id));
}
