import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { requireFirestore, requireFunctions } from '@shared/lib/firebase';
import type { CanonicalOrderStatus } from '@shared/lib/orderStatus';

export interface CheckoutSettings {
  storeName: string;
  tagline: string;
  acceptingOrders: boolean;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  offlinePaymentEnabled: boolean;
  offlinePaymentLabel: string;
  dailyBakingCapacity: number;
  preorderLeadDays: number;
  maxPreorderDays: number;
  availableTimeSlots: string[];
  operatingHours: string;
}

export interface DeliveryZoneOption {
  id: string;
  name: string;
  postalCodes: string[];
  deliveryFee: number;
  minOrderAmount: number;
  estimatedEta: string;
  isActive: boolean;
}

export interface DailyCapacityStatus {
  date: string;
  capacity: number;
  bookedUnits: number;
  remainingUnits: number;
  isFull: boolean;
}

export interface CreateOrderInput {
  idempotencyKey: string;
  fulfillmentType: 'delivery' | 'pickup';
  customerName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  doorNumber?: string;
  streetName?: string;
  area?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  landmark?: string;
  preferredDate: string;
  timeSlot: string;
  specialInstructions?: string;
  couponCode?: string | null;
  paymentMethod: 'offline_test';
}

export interface CreatedOrderResult {
  alreadyCreated: boolean;
  orderId: string;
  orderNumber: string;
  status: string;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  fulfillmentType: 'delivery' | 'pickup';
  preferredDate: string;
  timeSlot: string;
  paymentMethod: string;
  createdAt: string;
}

export interface CustomerOrderItem {
  id: string;
  productId: string | null;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderHistoryEntry {
  id: string;
  status: CanonicalOrderStatus;
  note: string | null;
  createdAt: string;
}

export interface CustomerOrderRecord {
  id: string;
  orderNumber: string;
  status: CanonicalOrderStatus;
  fulfillmentType: 'delivery' | 'pickup';
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  whatsappNumber: string | null;
  doorNumber: string | null;
  streetName: string | null;
  area: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  landmark: string | null;
  preferredDeliveryDate: string | null;
  deliveryTimeSlot: string | null;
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

const DEFAULT_SETTINGS: CheckoutSettings = {
  storeName: 'The Sweet Fix – Home Bakes',
  tagline: 'Happiness in Every Bite.',
  acceptingOrders: true,
  deliveryEnabled: true,
  pickupEnabled: true,
  offlinePaymentEnabled: true,
  offlinePaymentLabel: 'Pay on Delivery / Pickup (Test Mode)',
  dailyBakingCapacity: 30,
  preorderLeadDays: 1,
  maxPreorderDays: 14,
  availableTimeSlots: ['10:00 AM - 1:00 PM', '2:00 PM - 5:00 PM', '5:30 PM - 8:30 PM'],
  operatingHours: 'Wed - Sun · 10:00 AM – 7:00 PM',
};

export function mapOrderDocToCustomerRecord(
  id: string,
  row: Record<string, unknown>
): CustomerOrderRecord {
  const rawItems = Array.isArray(row.items) ? row.items : [];
  const rawHistory = Array.isArray(row.statusHistory) ? row.statusHistory : [];

  return {
    id,
    orderNumber: String(row.orderNumber ?? id),
    status: (row.status as CanonicalOrderStatus) ?? 'order_placed',
    fulfillmentType: row.fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
    customerName: String(row.customerName ?? ''),
    customerEmail: String(row.customerEmail ?? ''),
    customerPhone: typeof row.customerPhone === 'string' ? row.customerPhone : null,
    whatsappNumber: typeof row.whatsappNumber === 'string' ? row.whatsappNumber : null,
    doorNumber: typeof row.doorNumber === 'string' ? row.doorNumber : null,
    streetName: typeof row.streetName === 'string' ? row.streetName : null,
    area: typeof row.area === 'string' ? row.area : null,
    city: typeof row.city === 'string' ? row.city : null,
    state: typeof row.state === 'string' ? row.state : null,
    postalCode: typeof row.postalCode === 'string' ? row.postalCode : null,
    landmark: typeof row.landmark === 'string' ? row.landmark : null,
    preferredDeliveryDate:
      typeof row.preferredDeliveryDate === 'string' ? row.preferredDeliveryDate : null,
    deliveryTimeSlot:
      typeof row.deliveryTimeSlot === 'string' ? row.deliveryTimeSlot : null,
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

export async function fetchCheckoutSettings(): Promise<CheckoutSettings> {
  const db = requireFirestore();
  const snap = await getDoc(doc(db, 'storeSettings', 'main'));
  if (!snap.exists()) {
    return DEFAULT_SETTINGS;
  }

  const data = snap.data();
  const slots = Array.isArray(data.availableTimeSlots)
    ? data.availableTimeSlots.map((s) => String(s)).filter(Boolean)
    : DEFAULT_SETTINGS.availableTimeSlots;

  return {
    storeName: String(data.storeName ?? DEFAULT_SETTINGS.storeName),
    tagline: String(data.tagline ?? DEFAULT_SETTINGS.tagline),
    acceptingOrders: Boolean(data.acceptingOrders ?? true),
    deliveryEnabled: Boolean(data.deliveryEnabled ?? true),
    pickupEnabled: Boolean(data.pickupEnabled ?? true),
    offlinePaymentEnabled: Boolean(data.offlinePaymentEnabled ?? true),
    offlinePaymentLabel: String(
      data.offlinePaymentLabel ?? DEFAULT_SETTINGS.offlinePaymentLabel
    ),
    dailyBakingCapacity: Number(data.dailyBakingCapacity ?? 30),
    preorderLeadDays: Number(data.preorderLeadDays ?? 1),
    maxPreorderDays: Number(data.maxPreorderDays ?? 14),
    availableTimeSlots: slots.length > 0 ? slots : DEFAULT_SETTINGS.availableTimeSlots,
    operatingHours: String(data.operatingHours ?? DEFAULT_SETTINGS.operatingHours),
  };
}

export async function fetchActiveDeliveryZones(): Promise<DeliveryZoneOption[]> {
  const db = requireFirestore();
  const snap = await getDocs(
    query(collection(db, 'deliveryZones'), where('isActive', '==', true))
  );

  return snap.docs
    .map((d) => {
      const z = d.data();
      return {
        id: d.id,
        name: String(z.name ?? ''),
        postalCodes: Array.isArray(z.postalCodes) ? (z.postalCodes as string[]) : [],
        deliveryFee: Number(z.deliveryFee ?? 0),
        minOrderAmount: Number(z.minOrderAmount ?? 0),
        estimatedEta: String(z.estimatedEta ?? 'Scheduled same-day slot'),
        isActive: Boolean(z.isActive ?? true),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchDailyCapacity(dateStr: string): Promise<DailyCapacityStatus> {
  const functions = requireFunctions();
  const callable = httpsCallable<{ date: string }, DailyCapacityStatus>(
    functions,
    'getDailyCapacityStatus'
  );
  const res = await callable({ date: dateStr });
  return res.data;
}

export async function submitOrderAtomic(
  input: CreateOrderInput
): Promise<CreatedOrderResult> {
  const functions = requireFunctions();
  const callable = httpsCallable<CreateOrderInput, CreatedOrderResult>(
    functions,
    'createOrderAtomic'
  );
  const res = await callable(input);
  return res.data;
}

export async function fetchOrderByNumber(
  orderNumber: string
): Promise<CustomerOrderRecord | null> {
  const db = requireFirestore();
  const snap = await getDocs(
    query(collection(db, 'orders'), where('orderNumber', '==', orderNumber))
  );
  if (snap.empty) return null;
  const first = snap.docs[0];
  return mapOrderDocToCustomerRecord(first.id, first.data() as Record<string, unknown>);
}

export async function fetchMyOrders(userId: string): Promise<CustomerOrderRecord[]> {
  const db = requireFirestore();
  const snap = await getDocs(query(collection(db, 'orders'), where('userId', '==', userId)));
  return snap.docs
    .map((d) => mapOrderDocToCustomerRecord(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
