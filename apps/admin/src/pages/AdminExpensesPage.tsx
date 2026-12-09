import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Plus, Receipt, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Input, Skeleton, Textarea } from '@shared/components/ui';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { formatCurrency } from '@shared/lib/formatters';
import {
  createAdminExpense,
  deleteAdminExpense,
  fetchAdminExpenses,
  type AdminExpenseRecord,
} from '@shared/services/adminService';

const EXPENSE_CATEGORIES = [
  'Ingredients & Chocolate',
  'Packaging & Boxes',
  'Utilities & Oven',
  'Delivery & Logistics',
  'Marketing & Other',
];

export function AdminExpensesPage() {
  useDocumentTitle('Admin · Expenses');
  const [expenses, setExpenses] = useState<AdminExpenseRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [incurredOn, setIncurredOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [vendor, setVendor] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadExpenses = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const rows = await fetchAdminExpenses();
      setExpenses(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch expenses.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const handleAdd = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await createAdminExpense({
        title,
        category,
        amount: Math.max(0, Number(amount) || 0),
        incurredOn,
        vendor,
        notes,
      });
      setTitle('');
      setAmount('');
      setVendor('');
      setNotes('');
      await loadExpenses();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record expense.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Bakery Cost Ledger
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">Expenses</h2>
        </div>

        <Card surface="linen" className="px-5 py-3">
          <p className="text-[11px] font-medium tracking-wider text-espresso/65 uppercase">
            Total Recorded Expenses
          </p>
          <p className="font-serif text-2xl font-semibold text-espresso">
            {formatCurrency(totalSpent)}
          </p>
        </Card>
      </div>

      {error && (
        <Card surface="linen" className="flex items-start gap-2.5 p-4 text-xs text-espresso">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
          <span>{error}</span>
        </Card>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Expense Form */}
        <Card surface="linen" className="h-fit space-y-4 lg:col-span-5">
          <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-espresso">
            <Receipt className="h-5 w-5 text-caramel" />
            Record Bakery Expense
          </h3>
          <form onSubmit={(e) => void handleAdd(e)} className="space-y-3.5">
            <Input
              label="Expense Title"
              placeholder="Belgian couverture & butter restock"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-espresso">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-espresso/20 bg-ivory px-3.5 py-2.5 text-sm text-espresso"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Amount (₹)"
                type="number"
                min={0}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
              <Input
                label="Date"
                type="date"
                value={incurredOn}
                onChange={(e) => setIncurredOn(e.target.value)}
                required
              />
            </div>
            <Input
              label="Vendor (Optional)"
              placeholder="Supplier name"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
            />
            <Textarea
              label="Notes (Optional)"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <Button type="submit" variant="primary" size="md" fullWidth disabled={submitting}>
              <Plus className="h-4 w-4" />
              {submitting ? 'Saving...' : 'Add Expense'}
            </Button>
          </form>
        </Card>

        {/* Expense Table */}
        <div className="lg:col-span-7">
          {isLoading ? (
            <Skeleton className="h-64 w-full rounded-2xl" />
          ) : expenses.length === 0 ? (
            <Card surface="linen" className="p-10 text-center text-sm text-espresso/75">
              No bakery expenses logged yet. Expenses recorded here automatically calculate Net
              Profit on your Dashboard and Reports.
            </Card>
          ) : (
            <Card surface="linen" padded={false} className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-sm">
                  <thead className="border-b border-espresso/12 bg-espresso/5 text-xs font-semibold tracking-wider text-espresso/80 uppercase">
                    <tr>
                      <th className="px-5 py-3.5">Expense</th>
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5">Date</th>
                      <th className="px-5 py-3.5">Amount</th>
                      <th className="px-5 py-3.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-espresso/10 bg-ivory">
                    {expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-linen/40">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-espresso">{exp.title}</p>
                          {exp.vendor && (
                            <p className="text-xs text-espresso/65">{exp.vendor}</p>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge tone="linen">{exp.category}</Badge>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-espresso/75">{exp.incurredOn}</td>
                        <td className="px-5 py-3.5 font-serif font-semibold text-espresso">
                          {formatCurrency(exp.amount)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            aria-label={`Delete ${exp.title}`}
                            onClick={() => void deleteAdminExpense(exp.id).then(loadExpenses)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-espresso/60 hover:bg-linen hover:text-espresso cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
