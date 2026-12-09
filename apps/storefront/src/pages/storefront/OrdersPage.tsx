import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Download,
  LifeBuoy,
  PackageCheck,
  RotateCcw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, Container, SectionHeading, Skeleton } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { formatCurrency } from '@shared/lib/formatters';
import { downloadOrderInvoice } from '@shared/lib/invoice';
import { formatOrderStatus, formatPaymentStatus } from '@shared/lib/orderStatus';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@shared/lib/firebase';
import { fetchMyOrders, type CustomerOrderRecord } from '@shared/services/checkoutService';

export function OrdersPage() {
  useDocumentTitle('My Orders');
  const navigate = useNavigate();
  const { user } = useAuth();
  const { products } = useCatalog();
  const { addItem } = useCart();

  const [orders, setOrders] = useState<CustomerOrderRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }

    try {
      const rows = await fetchMyOrders(user.uid);
      setOrders(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your orders.');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  // Real-time Firestore status updates for customer's own orders
  useEffect(() => {
    if (!db || !isFirebaseConfigured || !user) return;

    const q = query(collection(db, 'orders'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(
      q,
      () => {
        void loadOrders();
      },
      () => {
        // Manual load state handles errors
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user, loadOrders]);

  const handleReorder = async (order: CustomerOrderRecord) => {
    setReorderingId(order.id);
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
      }
    }
    setReorderingId(null);
    navigate('/cart');
  };

  return (
    <div className="py-12 sm:py-16">
      <Container size="default" className="space-y-8">
        <SectionHeading
          eyebrow="Order History & Live Tracking"
          title="My Orders"
          description="Track your bakes in real time from oven to doorstep, download invoices, or reorder your favourites."
        />

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-36 w-full rounded-2xl" />
            <Skeleton className="h-36 w-full rounded-2xl" />
          </div>
        ) : error ? (
          <Card surface="linen" className="flex items-start gap-2.5 p-6 text-sm text-espresso">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-caramel" />
            <span>{error}</span>
          </Card>
        ) : orders.length === 0 ? (
          <Card surface="linen" className="flex flex-col items-center py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ivory text-caramel shadow-xs">
              <PackageCheck className="h-6 w-6" />
            </div>
            <h2 className="mt-5 font-serif text-2xl font-semibold text-espresso">
              No orders placed yet
            </h2>
            <p className="mt-2 max-w-md text-sm text-espresso/75">
              Browse our small-batch brownies, blondies, and assorted boxes to place your first
              pre-order.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button to="/menu" variant="primary">
                Shop Brownies &amp; Blondies
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button to="/boxes" variant="outline">
                Explore Assorted Boxes
              </Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <Card key={order.id} surface="linen" className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-espresso">
                        {order.orderNumber}
                      </span>
                      <Badge tone={order.status === 'cancelled' ? 'espresso' : 'caramel'}>
                        {formatOrderStatus(order.status)}
                      </Badge>
                      <Badge tone="ivory">
                        {order.fulfillmentType === 'pickup' ? 'Self-Pickup' : 'Home Delivery'}
                      </Badge>
                      <Badge tone="ivory">{formatPaymentStatus(order.paymentStatus)}</Badge>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-caramel">
                      <Calendar className="h-3.5 w-3.5" />
                      Slot: {order.preferredDeliveryDate ?? 'TBD'} ·{' '}
                      {order.deliveryTimeSlot ?? 'Standard'}
                    </p>
                  </div>

                  <span className="font-serif text-2xl font-semibold text-espresso">
                    {formatCurrency(order.totalAmount)}
                  </span>
                </div>

                <div className="rounded-xl border border-espresso/10 bg-ivory p-3.5 text-xs text-espresso/85">
                  <p>{order.items.map((it) => `${it.productName} × ${it.quantity}`).join(', ')}</p>
                  {order.cancellationReason && (
                    <p className="mt-1.5 font-medium text-caramel">
                      Cancellation Reason: {order.cancellationReason}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <Button to={`/orders/${order.orderNumber}`} variant="primary" size="sm">
                    Track &amp; View Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      void downloadOrderInvoice({
                        orderNumber: order.orderNumber,
                        status: order.status,
                        fulfillmentType: order.fulfillmentType,
                        customerName: order.customerName,
                        customerEmail: order.customerEmail,
                        customerPhone: order.customerPhone,
                        whatsappNumber: order.whatsappNumber,
                        addressSummary: null,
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
                      })
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    Invoice
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={reorderingId === order.id}
                    onClick={() => void handleReorder(order)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {reorderingId === order.id ? 'Adding...' : 'Reorder'}
                  </Button>
                  <Button
                    to={`/contact?order=${encodeURIComponent(order.orderNumber)}`}
                    variant="outline"
                    size="sm"
                  >
                    <LifeBuoy className="h-3.5 w-3.5" />
                    Support
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </Container>
    </div>
  );
}
