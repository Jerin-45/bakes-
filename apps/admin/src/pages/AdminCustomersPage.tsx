import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Mail, Phone, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, Skeleton } from '@shared/components/ui';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { formatCurrency } from '@shared/lib/formatters';
import { fetchAdminCustomers, type AdminCustomerRecord } from '@shared/services/adminService';

export function AdminCustomersPage() {
  useDocumentTitle('Admin · Customers');
  const [customers, setCustomers] = useState<AdminCustomerRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAdminCustomers();
      setCustomers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch customer directory.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Registered Accounts ({customers.length})
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">Customers</h2>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={() => void loadCustomers()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {error && (
        <Card surface="linen" className="flex items-start gap-2.5 p-4 text-xs text-espresso">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
          <span>{error}</span>
        </Card>
      )}

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : customers.length === 0 ? (
        <Card surface="linen" className="p-10 text-center text-sm text-espresso/75">
          No registered customers found in Cloud Firestore yet.
        </Card>
      ) : (
        <Card surface="linen" padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-espresso/12 bg-espresso/5 text-xs font-semibold tracking-wider text-espresso/80 uppercase">
                <tr>
                  <th className="px-5 py-4">Customer</th>
                  <th className="px-5 py-4">Contact</th>
                  <th className="px-5 py-4">Role</th>
                  <th className="px-5 py-4">Orders</th>
                  <th className="px-5 py-4">Lifetime Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso/10 bg-ivory">
                {customers.map((c) => (
                  <tr key={c.id} className="transition hover:bg-linen/45">
                    <td className="px-5 py-4">
                      <p className="font-medium text-espresso">{c.fullName}</p>
                      <p className="text-[11px] text-espresso/60">
                        Joined{' '}
                        {new Date(c.joinedAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs text-espresso/80 space-y-1">
                      <p className="flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5 text-caramel" />
                        {c.email}
                      </p>
                      {c.phone && (
                        <p className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-caramel" />
                          {c.phone}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={c.role === 'admin' ? 'caramel' : 'linen'}>{c.role}</Badge>
                    </td>
                    <td className="px-5 py-4 font-medium text-espresso">{c.ordersCount}</td>
                    <td className="px-5 py-4 font-serif font-semibold text-espresso">
                      {formatCurrency(c.totalSpent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
