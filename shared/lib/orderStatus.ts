export type CanonicalOrderStatus =
  | 'order_placed'
  | 'confirmed'
  | 'baking_in_progress'
  | 'packed'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export const ALL_ORDER_STATUSES: CanonicalOrderStatus[] = [
  'order_placed',
  'confirmed',
  'baking_in_progress',
  'packed',
  'out_for_delivery',
  'delivered',
  'cancelled',
];

export const ORDER_TIMELINE_STEPS: Array<{
  key: Exclude<CanonicalOrderStatus, 'cancelled'>;
  label: string;
  description: string;
}> = [
  {
    key: 'order_placed',
    label: 'Order Placed',
    description: 'Pre-order received by our studio',
  },
  {
    key: 'confirmed',
    label: 'Confirmed',
    description: 'Accepted & scheduled in bake queue',
  },
  {
    key: 'baking_in_progress',
    label: 'Baking in Progress',
    description: 'Small-batch trays in the oven',
  },
  {
    key: 'packed',
    label: 'Packed',
    description: 'Ribbon-tied & boxed with care',
  },
  {
    key: 'out_for_delivery',
    label: 'Out for Delivery',
    description: 'Dispatched / ready for collection',
  },
  {
    key: 'delivered',
    label: 'Delivered',
    description: 'Enjoy happiness in every bite',
  },
];

export function formatOrderStatus(status: string): string {
  switch (status) {
    case 'order_placed':
    case 'pending':
      return 'Order Placed';
    case 'confirmed':
      return 'Confirmed';
    case 'baking_in_progress':
    case 'baking':
      return 'Baking in Progress';
    case 'packed':
    case 'ready':
      return 'Packed';
    case 'out_for_delivery':
    case 'dispatched':
      return 'Out for Delivery';
    case 'delivered':
    case 'completed':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function formatPaymentStatus(status: string): string {
  switch (status) {
    case 'pending':
      return 'Payment Pending';
    case 'authorized':
      return 'Authorized';
    case 'captured':
      return 'Paid';
    case 'failed':
      return 'Voided / Unpaid';
    case 'refunded':
      return 'Refunded';
    default:
      return status;
  }
}
