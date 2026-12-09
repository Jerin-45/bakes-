import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  LifeBuoy,
  MapPin,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Card, Container, Divider, Skeleton } from '@shared/components/ui';
import { useCart } from '@/context/CartContext';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { cn } from '@shared/lib/cn';
import { formatCurrency } from '@shared/lib/formatters';
import { downloadOrderInvoice, type PrintableOrderData } from '@shared/lib/invoice';
import {
  formatOrderStatus,
  formatPaymentStatus,
  ORDER_TIMELINE_STEPS,
} from '@shared/lib/orderStatus';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@shared/lib/firebase';
import { fetchOrderByNumber, type CustomerOrderRecord } from '@shared/services/checkoutService';

function toPrintable(order: CustomerOrderRecord): PrintableOrderData {
  const addressSummary = [
    order.doorNumber,
    order.streetName,
    order.area,
    order.city,
    order.state,
    order.postalCode,
    order.landmark ? `Landmark: ${order.landmark}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  return {
    orderNumber: order.orderNumber,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    whatsappNumber: order.whatsappNumber,
    addressSummary: addressSummary || null,
    preferredDeliveryDate: order.preferredDeliveryDate,
    deliveryTimeSlot: order.deliveryTimeSlot,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    refundStatus: order.refundStatus,
    refundAmount: order.refundAmount,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    deliveryFee: order.deliveryFee,
    totalAmount: order.totalAmount,
    customerNote: order.customerNote,
    cancellationReason: order.cancellationReason,
    createdAt: order.createdAt,
    invoiceStoragePath: order.invoiceStoragePath,
    items: order.items,
    history: order.history,
  };
}

export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const navigate = useNavigate();
  const { products } = useCatalog();
  const { addItem } = useCart();

  useDocumentTitle(orderNumber ? `Order ${orderNumber}` : 'Order Details');

  const [order, setOrder] = useState<CustomerOrderRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [reorderNotice, setReorderNotice] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!orderNumber) {
      setIsLoading(false);
      return;
    }

    try {
      const res = await fetchOrderByNumber(orderNumber);
      setOrder(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify order in Cloud Firestore.');
    } finally {
      setIsLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  // Real-time Firestore listener for live order status & history
  useEffect(() => {
    if (!db || !isFirebaseConfigured || !orderNumber) return;

    const q = query(collection(db, 'orders'), where('orderNumber', '==', orderNumber));
    const unsubscribe = onSnapshot(
      q,
      () => {
        void loadOrder();
      },
      () => {
        // Fallback to manual refresh if snapshot listener fails
      }
    );

    return () => {
      unsubscribe();
    };
  }, [orderNumber, loadOrder]);

  const handleReorder = async () => {
    if (!order) return;
    setReordering(true);
    setReorderNotice(null);

    let addedCount = 0;
    const skippedNames: string[] = [];

    for (const item of order.items) {
      const liveProduct = item.productId
        ? products.find(
            (p) =>
              p.dbId === item.productId &&
              p.isActive &&
              !p.isArchived &&
              p.isAvailable &&
              p.stockQuantity > 0
          )
        : undefined;

      if (liveProduct) {
        await addItem(liveProduct.dbId, Math.min(item.quantity, liveProduct.stockQuantity));
        addedCount += 1;
      } else {
        skippedNames.push(item.productName);
      }
    }

    setReordering(false);
    if (addedCount === 0) {
      setReorderNotice(
        'None of the items from this order are currently available for reorder.'
      );
      return;
    }

    navigate('/cart', {
      state:
        skippedNames.length > 0
          ? { notice: `Unavailable items skipped: ${skippedNames.join(', ')}` }
          : undefined,
    });
  };

  if (isLoading) {
    return (
      <Container size="narrow" className="py-16">
        <Skeleton className="h-[460px] w-full rounded-3xl" />
      </Container>
    );
  }

  if (error || !order) {
    return (
      <Container size="narrow" className="py-16">
        <Card surface="linen" className="space-y-4 p-8 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-caramel" />
          <h1 className="font-serif text-2xl font-semibold text-espresso">Order Not Found</h1>
          <p className="text-sm text-espresso/75">
            {error ?? 'This order record could not be found under your account.'}
          </p>
          <Button to="/orders" variant="primary" size="md">
            View My Orders
          </Button>
        </Card>
      </Container>
    );
  }

  const isCancelled = order.status === 'cancelled';
  const currentStepIndex = ORDER_TIMELINE_STEPS.findIndex((s) => s.key === order.status);

  return (
    <div className="py-10 sm:py-16">
      <Container size="default" className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 text-xs font-medium tracking-wider text-espresso/75 uppercase hover:text-espresso"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Orders
          </Link>

          <Button type="button" variant="ghost" size="sm" onClick={() => void loadOrder()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Live Sync Active
          </Button>
        </div>

        <Card surface="ivory" className="space-y-8 p-6 sm:p-10 shadow-[var(--shadow-elevated)]">
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linen text-caramel">
                {isCancelled ? (
                  <XCircle className="h-6 w-6 text-espresso" />
                ) : (
                  <CheckCircle2 className="h-6 w-6" />
                )}
              </div>
              <div>
                <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
                  {isCancelled ? 'Order Cancelled' : 'Live Order Tracking'}
                </p>
                <h1 className="font-serif text-3xl font-semibold text-espresso">
                  Order {order.orderNumber}
                </h1>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge tone={isCancelled ? 'espresso' : 'caramel'}>
                {formatOrderStatus(order.status)}
              </Badge>
              <Badge tone="linen">
                {order.fulfillmentType === 'pickup' ? 'Self-Pickup' : 'Home Delivery'}
              </Badge>
              <Badge tone="linen">
                <CreditCard className="h-3 w-3" />
                {formatPaymentStatus(order.paymentStatus)}
              </Badge>
            </div>
          </div>

          {/* Visual Order Tracking Timeline */}
          {isCancelled ? (
            <Card surface="linen" className="space-y-2 border-espresso/20 p-5">
              <p className="font-serif text-lg font-semibold text-espresso">
                This order has been cancelled
              </p>
              {order.cancellationReason && (
                <p className="text-sm text-espresso/85">
                  <strong>Reason:</strong> {order.cancellationReason}
                </p>
              )}
              {order.refundStatus !== 'none' && (
                <p className="text-xs font-medium text-caramel">
                  Refund Status: {order.refundStatus} ({formatCurrency(order.refundAmount)})
                </p>
              )}
            </Card>
          ) : (
            <div className="rounded-2xl border border-espresso/10 bg-linen/65 p-5 sm:p-6">
              <p className="mb-5 text-xs font-semibold tracking-[0.18em] text-caramel uppercase">
                Order Progress Timeline
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
                {ORDER_TIMELINE_STEPS.map((step, index) => {
                  const completed = currentStepIndex >= index;
                  const isCurrent = currentStepIndex === index;
                  return (
                    <div
                      key={step.key}
                      className={cn(
                        'relative flex flex-col gap-2 rounded-xl border p-3.5 transition',
                        completed
                          ? 'border-caramel bg-ivory shadow-xs'
                          : 'border-espresso/10 bg-ivory/45 opacity-60'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            'inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold',
                            completed
                              ? 'bg-caramel text-ink-button'
                              : 'bg-linen text-espresso/60'
                          )}
                        >
                          {completed ? <Check className="h-4 w-4" /> : index + 1}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-semibold tracking-wider text-caramel uppercase">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="font-serif text-sm font-semibold text-espresso">{step.label}</p>
                      <p className="text-[11px] leading-snug text-espresso/75">{step.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Customer, Address & Bake Slot Info */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Card surface="linen" className="space-y-1.5 p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold tracking-wider text-caramel uppercase">
                <Calendar className="h-3.5 w-3.5" />
                Scheduled Bake Slot &amp; Payment
              </p>
              <p className="text-sm font-medium text-espresso">
                {order.preferredDeliveryDate ?? 'TBD'} · {order.deliveryTimeSlot ?? 'Standard'}
              </p>
              <p className="text-espresso/75">
                Method:{' '}
                {order.paymentMethod === 'offline_test' ? 'Offline (Test Mode)' : 'Online'} ·{' '}
                {formatPaymentStatus(order.paymentStatus)}
              </p>
            </Card>

            <Card surface="linen" className="space-y-1.5 p-4 text-xs">
              <p className="flex items-center gap-1.5 font-semibold tracking-wider text-caramel uppercase">
                <MapPin className="h-3.5 w-3.5" />
                {order.fulfillmentType === 'pickup' ? 'Customer Contact' : 'Delivery Details'}
              </p>
              <p className="text-sm font-medium text-espresso">{order.customerName}</p>
              <p className="text-espresso/75">
                Mobile: {order.customerPhone} · WhatsApp: {order.whatsappNumber}
              </p>
              {order.fulfillmentType === 'delivery' && (
                <p className="text-espresso/80">
                  {[
                    order.doorNumber,
                    order.streetName,
                    order.area,
                    order.city,
                    order.state,
                    order.postalCode,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  {order.landmark ? ` (${order.landmark})` : ''}
                </p>
              )}
            </Card>
          </div>

          {/* Line Items & Totals */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <h2 className="font-serif text-xl font-semibold text-espresso">Ordered Items</h2>
              <div className="divide-y divide-espresso/10 rounded-2xl border border-espresso/10 bg-linen/45 px-4">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-3 text-sm">
                    <span className="text-espresso">
                      {item.productName}{' '}
                      <span className="text-xs text-espresso/65">
                        × {item.quantity} ({formatCurrency(item.unitPrice)} each)
                      </span>
                    </span>
                    <span className="font-serif font-semibold text-espresso">
                      {formatCurrency(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>
              {order.customerNote && (
                <p className="text-xs italic text-caramel">
                  Special Instructions: {order.customerNote}
                </p>
              )}
            </div>

            <div className="space-y-2 rounded-2xl border border-espresso/10 bg-linen/70 p-5 text-sm lg:col-span-5">
              <h2 className="font-serif text-lg font-semibold text-espresso">Payment Summary</h2>
              <div className="flex justify-between text-espresso/80">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between font-medium text-caramel">
                  <span>Discount</span>
                  <span>− {formatCurrency(order.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-espresso/80">
                <span>Delivery</span>
                <span>{order.deliveryFee > 0 ? formatCurrency(order.deliveryFee) : 'Free (₹0)'}</span>
              </div>
              <Divider />
              <div className="flex items-baseline justify-between pt-1">
                <span className="font-semibold text-espresso">Total</span>
                <span className="font-serif text-2xl font-semibold text-espresso">
                  {formatCurrency(order.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Timestamped Status History */}
          <div className="space-y-3">
            <h2 className="flex items-center gap-2 font-serif text-xl font-semibold text-espresso">
              <Clock className="h-5 w-5 text-caramel" />
              Order Status History
            </h2>
            <div className="space-y-2.5 rounded-2xl border border-espresso/10 bg-linen/45 p-4 text-xs">
              {order.history.length === 0 ? (
                <p className="text-espresso/70">Placed at {new Date(order.createdAt).toLocaleString('en-IN')}</p>
              ) : (
                order.history.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-col justify-between gap-1 border-b border-espresso/10 pb-2 last:border-b-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div>
                      <span className="font-semibold text-espresso">
                        {formatOrderStatus(entry.status)}
                      </span>
                      {entry.note && <span className="text-espresso/80"> — {entry.note}</span>}
                    </div>
                    <span className="text-[11px] text-espresso/60">
                      {new Date(entry.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {reorderNotice && (
            <div className="flex items-start gap-2 rounded-xl border border-espresso/20 bg-linen p-3 text-xs text-espresso">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <span>{reorderNotice}</span>
            </div>
          )}

          {/* Customer Action Bar */}
          <div className="flex flex-wrap gap-3 border-t border-espresso/12 pt-5">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => void downloadOrderInvoice(toPrintable(order))}
            >
              <Download className="h-4 w-4" />
              Download Invoice
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={reordering}
              onClick={() => void handleReorder()}
            >
              <RotateCcw className="h-4 w-4" />
              {reordering ? 'Adding to Cart...' : 'Reorder Items'}
            </Button>
            <Button
              to={`/contact?order=${encodeURIComponent(order.orderNumber)}`}
              variant="outline"
              size="md"
            >
              <LifeBuoy className="h-4 w-4" />
              Contact Support
            </Button>
          </div>
        </Card>
      </Container>
    </div>
  );
}
