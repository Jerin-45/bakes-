import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, Skeleton } from '@shared/components/ui';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { formatCurrency } from '@shared/lib/formatters';
import { formatOrderStatus } from '@shared/lib/orderStatus';
import { isFirebaseConfigured } from '@shared/lib/firebase';
import {
  fetchAdminDashboardData,
  type AdminDashboardMetrics,
  type SalesChartPoint,
} from '@shared/services/adminService';

function SalesBarChart({
  title,
  subtitle,
  points,
}: {
  title: string;
  subtitle: string;
  points: SalesChartPoint[];
}) {
  const maxRevenue = Math.max(...points.map((p) => p.revenue), 1);

  return (
    <Card surface="linen" className="space-y-5 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="font-serif text-xl font-semibold text-espresso">{title}</h3>
          <p className="text-xs text-espresso/70">{subtitle}</p>
        </div>
        <span className="text-xs font-medium text-caramel">
          Total: {formatCurrency(points.reduce((s, p) => s + p.revenue, 0))}
        </span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="flex h-48 min-w-[340px] items-end justify-between gap-2 border-b border-espresso/15 pt-4">
          {points.map((pt) => {
            const pct = Math.max(4, Math.round((pt.revenue / maxRevenue) * 100));
            return (
              <div key={pt.label} className="group flex flex-1 flex-col items-center gap-2 h-full justify-end">
                <div className="text-[10px] font-medium text-espresso/75 opacity-0 transition group-hover:opacity-100">
                  {formatCurrency(pt.revenue)}
                </div>
                <div className="flex w-full max-w-10 flex-1 items-end">
                  <div
                    title={`${pt.label}: ${formatCurrency(pt.revenue)} (${pt.orders} orders)`}
                    style={{ height: `${pt.revenue === 0 ? 4 : pct}%` }}
                    className={
                      pt.revenue > 0
                        ? 'w-full rounded-t-lg bg-caramel transition-all duration-300 group-hover:bg-espresso'
                        : 'w-full rounded-t-lg bg-espresso/15'
                    }
                  />
                </div>
                <span className="text-[10px] font-medium text-espresso/75 whitespace-nowrap">
                  {pt.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

export function AdminDashboardPage() {
  useDocumentTitle('Admin · Dashboard');
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setError('Firebase is not configured in .env.local.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAdminDashboardData();
      setMetrics(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard metrics.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <Card surface="linen" className="space-y-4 p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-caramel" />
        <h2 className="font-serif text-2xl font-semibold text-espresso">
          Unable to load dashboard data
        </h2>
        <p className="text-sm text-espresso/75">{error}</p>
        <Button type="button" variant="primary" size="sm" onClick={() => void loadDashboard()}>
          Retry
        </Button>
      </Card>
    );
  }

  const kpiCards = [
    {
      label: 'Total Revenue',
      value: formatCurrency(metrics.totalRevenue),
      note: 'Non-cancelled orders',
      icon: IndianRupee,
    },
    {
      label: 'Net Profit',
      value: formatCurrency(metrics.netProfit),
      note: `After ${formatCurrency(metrics.totalExpenses)} expenses`,
      icon: TrendingUp,
    },
    {
      label: 'Total Orders',
      value: String(metrics.totalOrders),
      note: 'All recorded orders',
      icon: ShoppingCart,
    },
    {
      label: 'Products Sold',
      value: String(metrics.productsSold),
      note: 'Total units ordered',
      icon: Package,
    },
    {
      label: 'Pending Orders',
      value: String(metrics.pendingOrders),
      note: 'Awaiting confirmation / bake',
      icon: Clock,
    },
    {
      label: 'Completed Orders',
      value: String(metrics.completedOrders),
      note: 'Fulfilled & delivered',
      icon: CheckCircle2,
    },
    {
      label: 'Total Customers',
      value: String(metrics.totalCustomers),
      note: 'Registered customer accounts',
      icon: Users,
    },
    {
      label: 'Low-Stock Products',
      value: String(metrics.lowStockProducts.length),
      note: 'Stock ≤ 5 or unavailable',
      icon: AlertTriangle,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Live Firebase Telemetry
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">
            Bakery Business Dashboard
          </h2>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadDashboard()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button to="/reports" variant="primary" size="sm">
            Financial Reports
            <ArrowUpRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 8 KPI Cards on Linen Surface */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} surface="linen" className="space-y-2.5 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-espresso/75">{kpi.label}</span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-ivory text-caramel shadow-xs">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <p className="font-serif text-3xl font-semibold text-espresso">{kpi.value}</p>
              <p className="text-xs text-espresso/65">{kpi.note}</p>
            </Card>
          );
        })}
      </div>

      {/* Daily & Monthly Sales Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <SalesBarChart
          title="Daily Sales (Last 7 Days)"
          subtitle="Gross order revenue per day"
          points={metrics.dailySales}
        />
        <SalesBarChart
          title="Monthly Sales (Last 6 Months)"
          subtitle="Gross monthly order revenue"
          points={metrics.monthlySales}
        />
      </div>

      {/* Recent Orders, Bestselling Products, and Low-Stock Products */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Orders */}
        <Card surface="linen" className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-xl font-semibold text-espresso">Recent Orders</h3>
            <Button to="/orders" variant="primary" size="sm">
              Manage Orders
            </Button>
          </div>

          {metrics.recentOrders.length === 0 ? (
            <div className="rounded-xl border border-espresso/10 bg-ivory p-6 text-center text-sm text-espresso/70">
              No orders recorded in Cloud Firestore yet.
            </div>
          ) : (
            <div className="divide-y divide-espresso/10 rounded-xl border border-espresso/10 bg-ivory px-4">
              {metrics.recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-caramel">
                        {order.orderNumber}
                      </span>
                      <span className="text-sm font-medium text-espresso">
                        {order.customerName}
                      </span>
                    </div>
                    <p className="text-xs text-espresso/70">
                      {order.items.length > 0
                        ? order.items.map((it) => `${it.productName} × ${it.quantity}`).join(', ')
                        : 'Order items pending'}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 self-start sm:self-auto">
                    <Badge tone={order.status === 'delivered' ? 'caramel' : 'linen'}>
                      {formatOrderStatus(order.status)}
                    </Badge>
                    <span className="font-serif text-base font-semibold text-espresso">
                      {formatCurrency(order.totalAmount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Bestselling & Low-Stock Column */}
        <div className="space-y-6 lg:col-span-5">
          {/* Bestselling Products */}
          <Card surface="linen" className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-espresso">
                <Award className="h-5 w-5 text-caramel" />
                Bestselling Products
              </h3>
            </div>
            {metrics.bestsellingProducts.length === 0 ? (
              <div className="rounded-xl border border-espresso/10 bg-ivory p-4 text-xs text-espresso/70">
                Sales rankings will populate automatically once orders are placed.
              </div>
            ) : (
              <div className="space-y-2.5">
                {metrics.bestsellingProducts.map((item, idx) => (
                  <div
                    key={item.productName}
                    className="flex items-center justify-between gap-3 rounded-xl border border-espresso/10 bg-ivory px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-espresso">
                        {idx + 1}. {item.productName}
                      </p>
                      <p className="text-xs text-espresso/65">{item.unitsSold} units sold</p>
                    </div>
                    <span className="shrink-0 font-serif text-sm font-semibold text-espresso">
                      {formatCurrency(item.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Low-Stock Products */}
          <Card surface="linen" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-xl font-semibold text-espresso">Low-Stock Alerts</h3>
              <Button to="/inventory" variant="primary" size="sm">
                Inventory
              </Button>
            </div>

            {metrics.lowStockProducts.length === 0 ? (
              <div className="rounded-xl border border-espresso/10 bg-ivory p-4 text-xs text-espresso/75">
                All active products have healthy stock levels (&gt; 5 units).
              </div>
            ) : (
              <div className="space-y-2.5">
                {metrics.lowStockProducts.slice(0, 5).map((prod) => (
                  <div
                    key={prod.dbId}
                    className="flex items-center justify-between gap-3 rounded-xl border border-espresso/10 bg-ivory px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-espresso">{prod.name}</p>
                      <p className="font-mono text-[11px] text-caramel">{prod.id}</p>
                    </div>
                    <Badge tone="caramel">
                      {prod.stockQuantity === 0 ? 'Out of stock' : `${prod.stockQuantity} left`}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
