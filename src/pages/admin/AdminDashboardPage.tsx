import { ArrowUpRight, Flame, Package, ShoppingCart, TrendingUp } from 'lucide-react';
import { Badge, Button, Card } from '@/components/ui';
import { useCatalog } from '@/context/CatalogContext';
import { MOCK_INQUIRIES, MOCK_ORDERS } from '@/data/mockOrders';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatCurrency } from '@/lib/formatters';

export function AdminDashboardPage() {
  useDocumentTitle('Admin Overview');
  const { products } = useCatalog();

  const totalPreviewRevenue = MOCK_ORDERS.reduce((sum, order) => sum + order.totalAmount, 0);
  const activeOrders = MOCK_ORDERS.filter((o) => o.status !== 'completed').length;

  const stats = [
    {
      label: 'Active Bake Orders',
      value: String(activeOrders),
      note: '2 scheduled for today',
      icon: ShoppingCart,
    },
    {
      label: 'Preview Order Volume',
      value: formatCurrency(totalPreviewRevenue),
      note: 'Across 4 sample orders',
      icon: TrendingUp,
    },
    {
      label: 'Catalog SKUs',
      value: String(products.length),
      note: 'Brownies, blondies & boxes',
      icon: Package,
    },
    {
      label: 'Custom Box Inquiries',
      value: String(MOCK_INQUIRIES.length),
      note: '1 awaiting reply',
      icon: Flame,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Daily Studio Snapshot
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">
            Good afternoon, Baker
          </h2>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button to="/admin/orders" variant="secondary" size="sm">
            Manage Orders
          </Button>
          <Button to="/admin/products" variant="primary" size="sm">
            View Catalog
            <ArrowUpRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} surface="ivory" className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-espresso/70">{stat.label}</span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-linen text-caramel">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="font-serif text-3xl font-semibold text-espresso">{stat.value}</p>
              <p className="text-xs text-espresso/65">{stat.note}</p>
            </Card>
          );
        })}
      </div>

      {/* Recent Orders & Inquiries */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card surface="ivory" className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-espresso">Upcoming Bake Queue</h3>
            <Button to="/admin/orders" variant="ghost" size="sm">
              All orders
            </Button>
          </div>
          <div className="divide-y divide-espresso/10">
            {MOCK_ORDERS.map((order) => (
              <div
                key={order.id}
                className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-espresso">{order.orderNumber}</span>
                    <span className="text-xs text-espresso/60">· {order.customerName}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-espresso/75">{order.itemsSummary}</p>
                </div>
                <div className="flex items-center gap-3 self-start sm:self-auto">
                  <Badge tone={order.status === 'baking' ? 'caramel' : 'linen'}>
                    {order.status}
                  </Badge>
                  <span className="font-serif text-sm font-semibold text-espresso">
                    {formatCurrency(order.totalAmount)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card surface="linen" className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-espresso">Gifting Inquiries</h3>
            <Button to="/admin/customers" variant="ghost" size="sm">
              View all
            </Button>
          </div>
          <div className="space-y-3">
            {MOCK_INQUIRIES.map((inq) => (
              <div
                key={inq.id}
                className="rounded-xl border border-espresso/10 bg-ivory p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-espresso">{inq.name}</p>
                  <Badge tone={inq.status === 'new' ? 'caramel' : 'linen'}>{inq.status}</Badge>
                </div>
                <p className="text-xs text-espresso/80">
                  {inq.occasion} · {inq.boxQuantity} boxes
                </p>
                <p className="text-[11px] text-espresso/55">{inq.receivedAt}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
