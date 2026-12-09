import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  Download,
  MapPin,
  Phone,
  Printer,
  RefreshCw,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Card, Skeleton, Textarea } from '@shared/components/ui';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { cn } from '@shared/lib/cn';
import { formatCurrency } from '@shared/lib/formatters';
import { downloadOrderInvoice, printOrderSheet, type PrintableOrderData } from '@shared/lib/invoice';
import {
  ALL_ORDER_STATUSES,
  formatOrderStatus,
  formatPaymentStatus,
  type CanonicalOrderStatus,
} from '@shared/lib/orderStatus';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@shared/lib/firebase';
import {
  fetchAdminOrders,
  updateAdminOrderStatus,
  type AdminOrderRecord,
} from '@shared/services/adminService';

type PaymentFilter = 'all' | 'offline_test' | 'online' | 'captured' | 'pending' | 'refunded';

function toPrintable(order: AdminOrderRecord): PrintableOrderData {
  return {
    orderNumber: order.orderNumber,
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    whatsappNumber: order.whatsappNumber,
    addressSummary: order.deliveryAddressSummary,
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

export function AdminOrdersPage() {
  useDocumentTitle('Admin · Orders');
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | CanonicalOrderStatus>('all');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<Record<string, boolean>>({});

  // Cancellation / Rejection Reason Modal
  const [cancelModalOrder, setCancelModalOrder] = useState<AdminOrderRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadOrders = useCallback(async () => {
    setError(null);
    try {
      const data = await fetchAdminOrders();
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch orders.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  // Real-time Firestore listener for incoming orders & status history changes
  useEffect(() => {
    if (!db || !isFirebaseConfigured) return;

    const unsubscribe = onSnapshot(
      collection(db, 'orders'),
      () => {
        void loadOrders();
      },
      () => {
        // Initial fetch handles error display
      }
    );

    return () => {
      unsubscribe();
    };
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return orders.filter((ord) => {
      const matchesStatus = statusFilter === 'all' || ord.status === statusFilter;

      const matchesPayment =
        paymentFilter === 'all' ||
        (paymentFilter === 'offline_test' && ord.paymentMethod === 'offline_test') ||
        (paymentFilter === 'online' && ord.paymentMethod === 'online') ||
        (paymentFilter === 'captured' && ord.paymentStatus === 'captured') ||
        (paymentFilter === 'pending' && ord.paymentStatus === 'pending') ||
        (paymentFilter === 'refunded' && ord.paymentStatus === 'refunded');

      const matchesDate =
        !dateFilter ||
        ord.preferredDeliveryDate === dateFilter ||
        ord.createdAt.slice(0, 10) === dateFilter;

      const matchesSearch =
        q === '' ||
        ord.orderNumber.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerEmail.toLowerCase().includes(q) ||
        (ord.customerPhone ?? '').toLowerCase().includes(q);

      return matchesStatus && matchesPayment && matchesDate && matchesSearch;
    });
  }, [orders, statusFilter, paymentFilter, dateFilter, searchQuery]);

  const handleStatusChange = async (
    order: AdminOrderRecord,
    nextStatus: CanonicalOrderStatus,
    note?: string
  ) => {
    if (nextStatus === 'cancelled') {
      setCancelModalOrder(order);
      setCancelReason('');
      setCancelModalError(null);
      return;
    }

    setUpdatingId(order.id);
    setError(null);
    try {
      await updateAdminOrderStatus(order.id, nextStatus, note);
      await loadOrders();
      showToast(`Order ${order.orderNumber} updated to "${formatOrderStatus(nextStatus)}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update order status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmCancel = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!cancelModalOrder) return;
    if (!cancelReason.trim()) {
      setCancelModalError('Please enter a cancellation reason.');
      return;
    }

    setCancelling(true);
    setCancelModalError(null);
    try {
      await updateAdminOrderStatus(
        cancelModalOrder.id,
        'cancelled',
        undefined,
        cancelReason.trim()
      );
      const ordNum = cancelModalOrder.orderNumber;
      setCancelModalOrder(null);
      setCancelReason('');
      await loadOrders();
      showToast(`Order ${ordNum} cancelled — stock restored and payment status updated.`);
    } catch (err) {
      setCancelModalError(err instanceof Error ? err.message : 'Unable to cancel order.');
    } finally {
      setCancelling(false);
    }
  };

  const toggleHistory = (orderId: string) => {
    setExpandedHistoryIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Kitchen &amp; Dispatch Management ({orders.length})
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">Orders Queue</h2>
        </div>

        <Button type="button" variant="secondary" size="sm" onClick={() => void loadOrders()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {toast && (
        <Card surface="linen" className="flex items-center justify-between gap-3 p-4 text-xs text-espresso">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-caramel" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-espresso/60 hover:text-espresso cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </Card>
      )}

      {/* Search, Date & Payment Filters + Status Pills */}
      <Card surface="linen" className="space-y-4 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-espresso/55" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order ID (SF-1001) or customer name..."
              aria-label="Search orders"
              className="w-full rounded-xl border border-espresso/20 bg-ivory py-2.5 pr-4 pl-10 text-sm text-espresso placeholder:text-espresso/45 focus:border-caramel focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by order or delivery date"
              className="w-full rounded-xl border border-espresso/20 bg-ivory px-3.5 py-2.5 text-sm text-espresso focus:border-caramel focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as PaymentFilter)}
              aria-label="Filter by payment method or status"
              className="w-full rounded-xl border border-espresso/20 bg-ivory px-3.5 py-2.5 text-sm text-espresso focus:border-caramel focus:outline-none cursor-pointer"
            >
              <option value="all">Payment: All Methods &amp; Statuses</option>
              <option value="offline_test">Method: Offline Test Payment</option>
              <option value="online">Method: Online Payment</option>
              <option value="captured">Status: Paid (Captured)</option>
              <option value="pending">Status: Payment Pending</option>
              <option value="refunded">Status: Refunded</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-espresso/10 pt-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer',
                statusFilter === 'all'
                  ? 'bg-caramel text-ink-button'
                  : 'border border-espresso/15 bg-ivory text-ink-button hover:bg-ivory/80'
              )}
            >
              All ({orders.length})
            </button>
            {ALL_ORDER_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer',
                  statusFilter === status
                    ? 'bg-caramel text-ink-button'
                    : 'border border-espresso/15 bg-ivory text-ink-button hover:bg-ivory/80'
                )}
              >
                {formatOrderStatus(status)}
              </button>
            ))}
          </div>

          {(dateFilter || searchQuery || paymentFilter !== 'all' || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setDateFilter('');
                setSearchQuery('');
                setPaymentFilter('all');
                setStatusFilter('all');
              }}
              className="text-xs font-medium text-caramel underline underline-offset-4 hover:text-espresso cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </Card>

      {error && (
        <Card surface="linen" className="flex items-start gap-2.5 p-4 text-xs text-espresso">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
          <span>{error}</span>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-36 w-full rounded-2xl" />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <Card surface="linen" className="p-10 text-center text-sm text-espresso/75">
          No orders match your current filters.
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isExpanded = Boolean(expandedHistoryIds[order.id]);
            const isBusy = updatingId === order.id;

            return (
              <Card key={order.id} surface="linen" className="space-y-4 p-5 sm:p-6">
                {/* Top Summary Row */}
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-semibold text-espresso">
                        {order.orderNumber}
                      </span>
                      <Badge tone={order.status === 'delivered' ? 'caramel' : 'ivory'}>
                        {formatOrderStatus(order.status)}
                      </Badge>
                      <Badge tone="ivory">
                        {order.fulfillmentType === 'pickup' ? 'Self-Pickup' : 'Home Delivery'}
                      </Badge>
                      <Badge tone={order.paymentStatus === 'captured' ? 'caramel' : 'ivory'}>
                        <CreditCard className="h-3 w-3" />
                        {formatPaymentStatus(order.paymentStatus)}
                      </Badge>
                    </div>

                    <div className="space-y-1 text-xs text-espresso/80">
                      <p className="text-sm font-semibold text-espresso">
                        {order.customerName}{' '}
                        <span className="font-normal text-espresso/70">
                          ({order.customerEmail})
                        </span>
                      </p>
                      {(order.customerPhone || order.whatsappNumber) && (
                        <p className="flex flex-wrap items-center gap-3">
                          {order.customerPhone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3 w-3 text-caramel" />
                              Mobile: {order.customerPhone}
                            </span>
                          )}
                          {order.whatsappNumber && (
                            <span>WhatsApp: {order.whatsappNumber}</span>
                          )}
                        </p>
                      )}
                      {(order.preferredDeliveryDate || order.deliveryTimeSlot) && (
                        <p className="flex items-center gap-1.5 font-medium text-caramel">
                          <Calendar className="h-3.5 w-3.5" />
                          Bake Slot: {order.preferredDeliveryDate ?? 'TBD'} ·{' '}
                          {order.deliveryTimeSlot ?? 'Standard'}
                        </p>
                      )}
                      {order.deliveryAddressSummary && (
                        <p className="flex items-start gap-1.5">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-caramel" />
                          <span>{order.deliveryAddressSummary}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right Action Cluster */}
                  <div className="flex flex-col items-start gap-3 lg:items-end">
                    <div className="text-left lg:text-right">
                      <p className="font-serif text-2xl font-semibold text-espresso">
                        {formatCurrency(order.totalAmount)}
                      </p>
                      <p className="text-[11px] text-espresso/70">
                        Subtotal {formatCurrency(order.subtotal)}
                        {order.discountAmount > 0
                          ? ` · Disc −${formatCurrency(order.discountAmount)}`
                          : ''}
                        {order.deliveryFee > 0 ? ` · Del ${formatCurrency(order.deliveryFee)}` : ''}
                      </p>
                      {order.refundStatus !== 'none' && (
                        <p className="text-[11px] font-medium text-caramel">
                          Refund {order.refundStatus} ({formatCurrency(order.refundAmount)})
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.status === 'order_placed' && (
                        <>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusChange(
                                order,
                                'confirmed',
                                'Order accepted by bakery'
                              )
                            }
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void handleStatusChange(order, 'cancelled')}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </Button>
                        </>
                      )}

                      <select
                        aria-label={`Update status for ${order.orderNumber}`}
                        value={order.status}
                        disabled={isBusy}
                        onChange={(e) =>
                          void handleStatusChange(order, e.target.value as CanonicalOrderStatus)
                        }
                        className="rounded-xl border border-espresso/20 bg-ivory px-3 py-2 text-xs font-medium text-espresso focus:border-caramel focus:outline-none cursor-pointer"
                      >
                        {ALL_ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {formatOrderStatus(st)}
                          </option>
                        ))}
                      </select>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => printOrderSheet(toPrintable(order))}
                        aria-label={`Print ${order.orderNumber}`}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => void downloadOrderInvoice(toPrintable(order))}
                        aria-label={`Download invoice for ${order.orderNumber}`}
                      >
                        <Download className="h-3.5 w-3.5" />
                        Invoice
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Ordered Products & Notes */}
                <div className="rounded-xl border border-espresso/10 bg-ivory p-4 text-xs space-y-2">
                  <div className="divide-y divide-espresso/10">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between py-1.5">
                        <span className="font-medium text-espresso">
                          {item.productName}{' '}
                          <span className="font-normal text-espresso/65">
                            × {item.quantity} ({formatCurrency(item.unitPrice)} each)
                          </span>
                        </span>
                        <span className="font-semibold text-espresso">
                          {formatCurrency(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.customerNote && (
                    <p className="border-t border-espresso/10 pt-2 italic text-caramel">
                      Special Instructions: {order.customerNote}
                    </p>
                  )}

                  {order.cancellationReason && (
                    <p className="border-t border-espresso/10 pt-2 font-medium text-espresso">
                      Cancellation Reason: {order.cancellationReason}
                    </p>
                  )}
                </div>

                {/* Status History Toggle */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleHistory(order.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-espresso/80 hover:text-espresso cursor-pointer"
                  >
                    <Clock className="h-3.5 w-3.5 text-caramel" />
                    <span>Order Status History ({order.history.length})</span>
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-2.5 space-y-2 rounded-xl border border-espresso/10 bg-ivory p-3.5 text-xs">
                      {order.history.length === 0 ? (
                        <p className="text-espresso/65">No history entries recorded.</p>
                      ) : (
                        order.history.map((h) => (
                          <div key={h.id} className="flex flex-wrap items-baseline justify-between gap-2">
                            <div>
                              <span className="font-semibold text-espresso">
                                {formatOrderStatus(h.status)}
                              </span>
                              {h.note && <span className="text-espresso/75"> — {h.note}</span>}
                            </div>
                            <span className="text-[11px] text-espresso/60">
                              {new Date(h.createdAt).toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Cancellation / Rejection Reason Modal */}
      {cancelModalOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-order-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/55 p-4 backdrop-blur-xs"
        >
          <Card surface="ivory" className="w-full max-w-md space-y-4 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-espresso/12 pb-3">
              <div>
                <p className="font-mono text-xs text-caramel">{cancelModalOrder.orderNumber}</p>
                <h3 id="cancel-order-title" className="font-serif text-xl font-semibold text-espresso">
                  Cancel / Reject Order
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCancelModalOrder(null)}
                aria-label="Close modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-espresso/15 text-espresso hover:bg-linen cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-espresso/80">
              Cancelling this order automatically restores product stock quantities and updates any
              captured payment to Refunded. Please enter a clear reason for the customer.
            </p>

            {cancelModalError && (
              <div className="flex items-start gap-2 rounded-xl border border-espresso/25 bg-linen p-3 text-xs text-espresso">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <span>{cancelModalError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleConfirmCancel(e)} className="space-y-4">
              <Textarea
                label="Cancellation Reason"
                rows={3}
                placeholder="e.g. Baking slot capacity reached / Customer requested cancellation / Delivery zone unreachable"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                required
              />

              <div className="flex justify-end gap-2.5 border-t border-espresso/12 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={cancelling}
                  onClick={() => setCancelModalOrder(null)}
                >
                  Keep Order
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={cancelling}>
                  {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
