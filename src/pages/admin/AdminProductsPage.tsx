import { useState, type FormEvent } from 'react';
import { Edit3, RotateCcw, X } from 'lucide-react';
import { Badge, Button, Card, Input, Textarea } from '@/components/ui';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  calculateDiscountPercentage,
  formatCategoryLabel,
  formatCurrency,
} from '@/lib/formatters';
import type { Product, ProductCategory } from '@/types';

interface ProductEditFormState {
  name: string;
  category: ProductCategory;
  description: string;
  ingredients: string;
  allergens: string;
  weight: string;
  portionSize: string;
  originalPrice: string;
  offerPrice: string;
  stockQuantity: string;
  isAvailable: boolean;
  preparationTime: string;
  imagesText: string;
  isTemporaryImage: boolean;
}

function toFormState(product: Product): ProductEditFormState {
  return {
    name: product.name,
    category: product.category,
    description: product.description,
    ingredients: product.ingredients ?? '',
    allergens: product.allergens ?? '',
    weight: product.weight ?? '',
    portionSize: product.portionSize ?? '',
    originalPrice: product.originalPrice !== null ? String(product.originalPrice) : '',
    offerPrice: String(product.offerPrice),
    stockQuantity: String(product.stockQuantity),
    isAvailable: product.isAvailable,
    preparationTime: product.preparationTime ?? '',
    imagesText: product.images.join(', '),
    isTemporaryImage: product.isTemporaryImage,
  };
}

export function AdminProductsPage() {
  useDocumentTitle('Admin · Bakes & Boxes');
  const { products, updateProduct, resetCatalog } = useCatalog();
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formState, setFormState] = useState<ProductEditFormState | null>(null);

  const openEditor = (product: Product) => {
    setEditingProduct(product);
    setFormState(toFormState(product));
  };

  const closeEditor = () => {
    setEditingProduct(null);
    setFormState(null);
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingProduct || !formState) return;

    const parsedOriginal = formState.originalPrice.trim()
      ? Number(formState.originalPrice)
      : null;
    const parsedOffer = Math.max(0, Number(formState.offerPrice) || editingProduct.offerPrice);
    const parsedStock = Math.max(0, Number(formState.stockQuantity) || 0);
    const parsedImages = formState.imagesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    updateProduct(editingProduct.id, {
      name: formState.name.trim() || editingProduct.name,
      category: formState.category,
      description: formState.description.trim() || editingProduct.description,
      ingredients: formState.ingredients.trim() || null,
      allergens: formState.allergens.trim() || null,
      weight: formState.weight.trim() || null,
      portionSize: formState.portionSize.trim() || null,
      originalPrice:
        parsedOriginal !== null && !Number.isNaN(parsedOriginal) ? parsedOriginal : null,
      offerPrice: parsedOffer,
      stockQuantity: parsedStock,
      isAvailable: formState.isAvailable,
      preparationTime: formState.preparationTime.trim() || null,
      images: parsedImages.length > 0 ? parsedImages : editingProduct.images,
      isTemporaryImage: formState.isTemporaryImage,
    });

    closeEditor();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Opening-Offer Catalogue ({products.length} Items)
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">
            Bakes &amp; Boxes Editor
          </h2>
          <p className="mt-1 text-xs text-espresso/75">
            Update unconfirmed weights, ingredients, allergens, original prices, stock, and
            photos. Changes update the storefront immediately.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={resetCatalog}>
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Opening Defaults
        </Button>
      </div>

      <Card surface="ivory" padded={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-espresso/12 bg-linen/70 text-xs font-semibold tracking-wider text-espresso/80 uppercase">
              <tr>
                <th className="px-5 py-4">ID &amp; Product</th>
                <th className="px-5 py-4">Category</th>
                <th className="px-5 py-4">Offer / Original</th>
                <th className="px-5 py-4">Stock</th>
                <th className="px-5 py-4">Unconfirmed Details</th>
                <th className="px-5 py-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-espresso/10">
              {products.map((product) => {
                const discountPct = calculateDiscountPercentage(
                  product.originalPrice,
                  product.offerPrice
                );
                const pendingCount = [
                  product.ingredients,
                  product.allergens,
                  product.weight,
                  product.portionSize,
                  product.originalPrice,
                  product.preparationTime,
                ].filter((val) => val === null).length;

                return (
                  <tr key={product.id} className="transition hover:bg-linen/35">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-caramel">{product.id}</span>
                        <span className="font-medium text-espresso">{product.name}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-espresso/65 line-clamp-1">
                        {product.description}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs text-espresso/80">
                      {formatCategoryLabel(product.category)}
                    </td>
                    <td className="px-5 py-4">
                      <span className="font-serif font-semibold text-espresso">
                        {formatCurrency(product.offerPrice)}
                      </span>
                      {product.originalPrice !== null ? (
                        <p className="text-[11px] text-espresso/60">
                          Was {formatCurrency(product.originalPrice)}
                          {discountPct !== null ? ` (${discountPct}% off)` : ''}
                        </p>
                      ) : (
                        <p className="text-[11px] text-espresso/55">Original: Pending</p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={product.isAvailable && product.stockQuantity > 0 ? 'caramel' : 'linen'}>
                        {product.isAvailable && product.stockQuantity > 0
                          ? `In Stock (${product.stockQuantity})`
                          : 'Unavailable'}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-xs text-espresso/75">
                      {pendingCount > 0 ? `${pendingCount} fields pending` : 'All confirmed'}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditor(product)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Edit Modal */}
      {editingProduct && formState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-product-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 p-4 backdrop-blur-xs"
        >
          <Card
            surface="ivory"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-espresso/12 pb-4">
              <div>
                <p className="font-mono text-xs text-caramel">{editingProduct.id}</p>
                <h3 id="edit-product-title" className="font-serif text-2xl font-semibold text-espresso">
                  Edit Product Details
                </h3>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                aria-label="Close editor"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-espresso/15 text-espresso hover:bg-linen cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Product Name"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  required
                />
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium tracking-wide text-espresso">
                    Category
                  </label>
                  <select
                    value={formState.category}
                    onChange={(e) =>
                      setFormState({ ...formState, category: e.target.value as ProductCategory })
                    }
                    className="w-full rounded-xl border border-espresso/20 bg-ivory px-4 py-2.5 text-sm text-espresso focus:border-caramel focus:outline-none focus:ring-2 focus:ring-caramel/20"
                  >
                    <option value="brownies">Brownies</option>
                    <option value="blondies">Blondies</option>
                    <option value="assorted-boxes">Assorted Boxes</option>
                  </select>
                </div>
              </div>

              <Textarea
                label="Description"
                rows={2}
                value={formState.description}
                onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Offer Price (₹)"
                  type="number"
                  min={0}
                  value={formState.offerPrice}
                  onChange={(e) => setFormState({ ...formState, offerPrice: e.target.value })}
                  required
                />
                <Input
                  label="Original Price (₹, optional)"
                  type="number"
                  min={0}
                  placeholder="Pending"
                  value={formState.originalPrice}
                  onChange={(e) => setFormState({ ...formState, originalPrice: e.target.value })}
                />
                <Input
                  label="Stock Quantity"
                  type="number"
                  min={0}
                  value={formState.stockQuantity}
                  onChange={(e) => setFormState({ ...formState, stockQuantity: e.target.value })}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Weight (e.g. 120g)"
                  placeholder="Pending confirmation"
                  value={formState.weight}
                  onChange={(e) => setFormState({ ...formState, weight: e.target.value })}
                />
                <Input
                  label="Portion Size (e.g. 1 Square)"
                  placeholder="Pending confirmation"
                  value={formState.portionSize}
                  onChange={(e) => setFormState({ ...formState, portionSize: e.target.value })}
                />
                <Input
                  label="Preparation Time"
                  placeholder="e.g. 4–6 hours"
                  value={formState.preparationTime}
                  onChange={(e) =>
                    setFormState({ ...formState, preparationTime: e.target.value })
                  }
                />
              </div>

              <Textarea
                label="Ingredients"
                rows={2}
                placeholder="Enter confirmed ingredients list..."
                value={formState.ingredients}
                onChange={(e) => setFormState({ ...formState, ingredients: e.target.value })}
              />

              <Input
                label="Allergen Information"
                placeholder="e.g. Contains dairy, wheat, tree nuts"
                value={formState.allergens}
                onChange={(e) => setFormState({ ...formState, allergens: e.target.value })}
              />

              <Input
                label="Image URLs (comma-separated)"
                value={formState.imagesText}
                onChange={(e) => setFormState({ ...formState, imagesText: e.target.value })}
              />

              <div className="flex flex-wrap gap-6 pt-1 text-xs font-medium text-espresso">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.isAvailable}
                    onChange={(e) =>
                      setFormState({ ...formState, isAvailable: e.target.checked })
                    }
                    className="h-4 w-4 accent-caramel"
                  />
                  Available for Purchase
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formState.isTemporaryImage}
                    onChange={(e) =>
                      setFormState({ ...formState, isTemporaryImage: e.target.checked })
                    }
                    className="h-4 w-4 accent-caramel"
                  />
                  Mark Photo as Temporary
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-espresso/12 pt-4">
                <Button type="button" variant="outline" size="md" onClick={closeEditor}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md">
                  Save Product Changes
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
