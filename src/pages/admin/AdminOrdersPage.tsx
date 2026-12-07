import { useState } from 'react';
import { Badge, Card } from '@/components/ui';
import { MOCK_ORDERS } from '@/data/mockOrders';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { cn } from '@/lib/cn';
import { formatCurrency } from '@/lib/formatters';
import type { OrderStatus } from '@/types';

const STATUS_FILTERS: Array<{ label: string; value: 'all' | OrderStatus }> = [
  { label: 'All', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Baking', value: 'baking' },
  { label: 'Ready', value: 'ready' },
  { label: 'Dispatched', value: 'dispatched' },
];

export function AdminOrdersPage() {
  useDocumentTitle('Admin · Orders Queue');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');

  const visibleOrders =
    statusFilter === 'all'
      ? MOCK_ORDERS
      : MOCK_ORDERS.filter((order) => order.status === statusFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Kitchen Fulfillment
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">Orders Queue</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setStatusFilter(filter.value)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer',
                statusFilter === filter.value
                  ? 'bg-caramel text-ink-button'
                  : 'border border-espresso/15 bg-linen/70 text-ink-button hover:bg-linen'
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {visibleOrders.map((order) => (
          <Card key={order.id} surface="ivory" className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-serif text-lg font-semibold text-espresso">
                  {order.orderNumber}
                </span>
                <Badge tone={order.status === 'baking' ? 'caramel' : 'linen'}>
                  {order.status}
                </Badge>
                <span className="text-xs text-espresso/60">{order.scheduledDate}</span>
              </div>
              <p className="text-sm font-medium text-espresso">
                {order.customerName}{' '}
                <span className="font-normal text-espresso/65">({order.customerEmail})</span>
              </p>
              <p className="text-xs text-espresso/80">{order.itemsSummary}</p>
              {order.portalNote && (
                <p className="text-xs italic text-caramel">Note: {order.portalNote}</p>
              )}
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-espresso/10 pt-3 sm:border-t-0 sm:pt-0">
              <span className="font-serif text-xl font-semibold text-espresso">
                {formatCurrency(order.totalAmount)}
              </span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
