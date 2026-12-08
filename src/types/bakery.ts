export type ProductCategory = 'brownies' | 'blondies' | 'assorted-boxes';

export type DietaryTag = 'Signature' | 'Opening Offer' | 'Bestseller' | 'Eggless Option';

export interface Product {
  /** Human-readable SKU such as TSF-001 */
  id: string;
  /** Database UUID primary key from public.products */
  dbId: string;
  slug: string;
  name: string;
  images: string[];
  isTemporaryImage: boolean;
  description: string;
  category: ProductCategory;
  /** Unconfirmed details stay null until set by the bakery admin */
  ingredients: string | null;
  allergens: string | null;
  weight: string | null;
  portionSize: string | null;
  originalPrice: number | null;
  offerPrice: number;
  productionCost: number | null;
  stockQuantity: number;
  isAvailable: boolean;
  preparationTime: string | null;
  isFeatured: boolean;
  isActive: boolean;
  isArchived: boolean;
  tags: DietaryTag[];
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type OrderStatus = 'pending' | 'baking' | 'ready' | 'dispatched' | 'completed';

export interface OrderSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  itemsSummary: string;
  itemCount: number;
  totalAmount: number;
  status: OrderStatus;
  scheduledDate: string;
  portalNote?: string;
}

export interface CustomerInquiry {
  id: string;
  name: string;
  email: string;
  occasion: string;
  boxQuantity: number;
  receivedAt: string;
  status: 'new' | 'replied' | 'booked';
}
