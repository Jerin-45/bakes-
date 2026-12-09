import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Download, RefreshCw } from 'lucide-react';
import { Button, Card, Skeleton } from '@shared/components/ui';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { formatCurrency } from '@shared/lib/formatters';
import {
  fetchAdminDashboardData,
  fetchAdminExpenses,
  type AdminDashboardMetrics,
  type AdminExpenseRecord,
} from '@shared/services/adminService';

export function AdminReportsPage() {
  useDocumentTitle('Admin · Financial Reports');
  const [metrics, setMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [expenses, setExpenses] = useState<AdminExpenseRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [dash, exp] = await Promise.all([fetchAdminDashboardData(), fetchAdminExpenses()]);
      setMetrics(dash);
      setExpenses(exp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate reports.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleDownloadCsv = () => {
    if (!metrics) return;
    const rows = [
      ['Metric', 'Value'],
      ['Total Revenue (INR)', String(metrics.totalRevenue)],
      ['Total Expenses (INR)', String(metrics.totalExpenses)],
      ['Net Profit (INR)', String(metrics.netProfit)],
      ['Total Orders', String(metrics.totalOrders)],
      ['Completed Orders', String(metrics.completedOrders)],
      ['Pending Orders', String(metrics.pendingOrders)],
      ['Products Sold', String(metrics.productsSold)],
      ['Total Customers', String(metrics.totalCustomers)],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `the-sweet-fix-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-60" />
        <div className="grid gap-5 sm:grid-cols-3">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <Card surface="linen" className="space-y-3 p-8 text-center">
        <AlertCircle className="mx-auto h-7 w-7 text-caramel" />
        <p className="text-sm text-espresso/80">{error}</p>
        <Button type="button" variant="primary" size="sm" onClick={() => void loadReports()}>
          Retry
        </Button>
      </Card>
    );
  }

  const profitMargin =
    metrics.totalRevenue > 0
      ? Math.round((metrics.netProfit / metrics.totalRevenue) * 100)
      : 0;

  const expenseByCategory = expenses.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] ?? 0) + item.amount;
    return acc;
  }, {});

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Admin-Only Financial Insights
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">
            Business Reports
          </h2>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadReports()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={handleDownloadCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Profit & Loss Summary */}
      <div className="grid gap-5 md:grid-cols-3">
        <Card surface="linen" className="space-y-2 p-6">
          <p className="text-xs font-medium tracking-wider text-espresso/70 uppercase">
            Gross Sales Revenue
          </p>
          <p className="font-serif text-3xl font-semibold text-espresso">
            {formatCurrency(metrics.totalRevenue)}
          </p>
          <p className="text-xs text-espresso/65">{metrics.totalOrders} total orders</p>
        </Card>

        <Card surface="linen" className="space-y-2 p-6">
          <p className="text-xs font-medium tracking-wider text-espresso/70 uppercase">
            Operating Expenses
          </p>
          <p className="font-serif text-3xl font-semibold text-espresso">
            {formatCurrency(metrics.totalExpenses)}
          </p>
          <p className="text-xs text-espresso/65">{expenses.length} recorded expense entries</p>
        </Card>

        <Card surface="linen" className="space-y-2 p-6">
          <p className="text-xs font-medium tracking-wider text-espresso/70 uppercase">
            Net Profit ({profitMargin}% Margin)
          </p>
          <p className="font-serif text-3xl font-semibold text-espresso">
            {formatCurrency(metrics.netProfit)}
          </p>
          <p className="text-xs text-espresso/65">{metrics.productsSold} units sold</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Monthly Revenue Breakdown */}
        <Card surface="linen" className="space-y-4">
          <h3 className="font-serif text-xl font-semibold text-espresso">
            Monthly Revenue Summary
          </h3>
          <div className="divide-y divide-espresso/10 rounded-xl border border-espresso/10 bg-ivory px-4">
            {metrics.monthlySales.map((m) => (
              <div key={m.label} className="flex items-center justify-between py-3 text-sm">
                <span className="font-medium text-espresso">{m.label}</span>
                <span className="text-xs text-espresso/70">{m.orders} orders</span>
                <span className="font-serif font-semibold text-espresso">
                  {formatCurrency(m.revenue)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* Expenses Breakdown */}
        <Card surface="linen" className="space-y-4">
          <h3 className="font-serif text-xl font-semibold text-espresso">
            Expenses by Category
          </h3>
          {Object.keys(expenseByCategory).length === 0 ? (
            <div className="rounded-xl border border-espresso/10 bg-ivory p-6 text-xs text-espresso/70">
              No expenses logged yet. Add expenses on the Expenses page to see category totals.
            </div>
          ) : (
            <div className="divide-y divide-espresso/10 rounded-xl border border-espresso/10 bg-ivory px-4">
              {Object.entries(expenseByCategory).map(([cat, total]) => (
                <div key={cat} className="flex items-center justify-between py-3 text-sm">
                  <span className="font-medium text-espresso">{cat}</span>
                  <span className="font-serif font-semibold text-espresso">
                    {formatCurrency(total)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
