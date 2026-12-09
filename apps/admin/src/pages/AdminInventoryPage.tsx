import { useState } from 'react';
import { AlertTriangle, Minus, Plus, RefreshCw } from 'lucide-react';
import { Badge, Button, Card } from '@shared/components/ui';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { cn } from '@shared/lib/cn';
import { formatCategoryLabel } from '@shared/lib/formatters';

export function AdminInventoryPage() {
  useDocumentTitle('Admin · Inventory');
  const { products, isLoading, refreshCatalog, updateProduct } = useCatalog();
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const visibleProducts = onlyLowStock
    ? products.filter((p) => p.stockQuantity <= 5 || !p.isAvailable)
    : products;

  const adjustStock = async (dbId: string, nextStock: number, isAvailable: boolean) => {
    setBusyId(dbId);
    try {
      await updateProduct(dbId, {
        stockQuantity: Math.max(0, nextStock),
        isAvailable,
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Kitchen Stock Control
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">Inventory</h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setOnlyLowStock((prev) => !prev)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition cursor-pointer',
              onlyLowStock
                ? 'bg-caramel text-ink-button'
                : 'border border-espresso/15 bg-linen text-ink-button'
            )}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Low Stock Only
          </button>
          <Button type="button" variant="secondary" size="sm" onClick={() => void refreshCatalog()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      <Card surface="linen" padded={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-espresso/12 bg-espresso/5 text-xs font-semibold tracking-wider text-espresso/80 uppercase">
              <tr>
                <th className="px-5 py-4">Product</th>
                <th className="px-5 py-4">Category</th>
                <th className="px-5 py-4">Stock Level</th>
                <th className="px-5 py-4">Availability</th>
                <th className="px-5 py-4 text-right">Quick Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-espresso/10 bg-ivory">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-xs text-espresso/70">
                    Loading inventory...
                  </td>
                </tr>
              ) : (
                visibleProducts.map((product) => {
                  const isLow = product.stockQuantity <= 5;
                  return (
                    <tr key={product.dbId} className="transition hover:bg-linen/45">
                      <td className="px-5 py-4">
                        <p className="font-medium text-espresso">{product.name}</p>
                        <p className="font-mono text-[11px] text-caramel">{product.id}</p>
                      </td>
                      <td className="px-5 py-4 text-xs text-espresso/80">
                        {formatCategoryLabel(product.category)}
                      </td>
                      <td className="px-5 py-4">
                        <Badge tone={isLow ? 'caramel' : 'linen'}>
                          {product.stockQuantity} units
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <Button
                          type="button"
                          size="sm"
                          variant={product.isAvailable ? 'secondary' : 'outline'}
                          disabled={busyId === product.dbId}
                          onClick={() =>
                            void adjustStock(
                              product.dbId,
                              product.stockQuantity,
                              !product.isAvailable
                            )
                          }
                        >
                          {product.isAvailable ? 'Available' : 'Paused'}
                        </Button>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-2 rounded-full border border-espresso/15 bg-linen p-1">
                          <button
                            type="button"
                            aria-label={`Decrease stock for ${product.name}`}
                            disabled={busyId === product.dbId || product.stockQuantity <= 0}
                            onClick={() =>
                              void adjustStock(
                                product.dbId,
                                product.stockQuantity - 1,
                                product.isAvailable
                              )
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-ivory text-espresso hover:bg-caramel hover:text-ink-button disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-7 text-center text-xs font-semibold text-espresso">
                            {product.stockQuantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Increase stock for ${product.name}`}
                            disabled={busyId === product.dbId}
                            onClick={() =>
                              void adjustStock(
                                product.dbId,
                                product.stockQuantity + 1,
                                true
                              )
                            }
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-ivory text-espresso hover:bg-caramel hover:text-ink-button disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
