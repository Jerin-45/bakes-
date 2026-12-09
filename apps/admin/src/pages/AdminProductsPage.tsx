import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowUpDown,
  CheckCircle2,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ImageWithSkeleton } from '@shared/components/common';
import { Badge, Button, Card, ConfirmDialog, Input, Skeleton, Textarea } from '@shared/components/ui';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { cn } from '@shared/lib/cn';
import {
  calculateDiscountPercentage,
  calculateProfitMarginPercentage,
  calculateUnitGrossProfit,
  formatCategoryLabel,
  formatCurrency,
} from '@shared/lib/formatters';
import {
  validateNonNegativeNumber,
  validateStockQuantity,
} from '@shared/lib/validation';
import { uploadProductImages } from '@shared/services/catalogService';
import type { Product, ProductCategory } from '@shared/types';

type CategoryFilter = 'all' | ProductCategory;
type StatusFilter = 'active' | 'all' | 'featured' | 'sold-out' | 'archived';
type SortKey = 'sku' | 'name' | 'price-asc' | 'price-desc' | 'stock-asc' | 'profit-desc';

interface ProductFormState {
  sku: string;
  name: string;
  category: ProductCategory;
  description: string;
  ingredients: string;
  allergens: string;
  weight: string;
  portionSize: string;
  originalPrice: string;
  offerPrice: string;
  productionCost: string;
  stockQuantity: string;
  preparationTime: string;
  isAvailable: boolean;
  isFeatured: boolean;
  isTemporaryImage: boolean;
  images: string[];
}

interface FormFieldErrors {
  sku?: string | null;
  name?: string | null;
  description?: string | null;
  originalPrice?: string | null;
  offerPrice?: string | null;
  productionCost?: string | null;
  stockQuantity?: string | null;
}

type ConfirmActionState =
  | { type: 'archive'; product: Product; nextArchived: boolean }
  | { type: 'remove'; product: Product };

function createEmptyForm(suggestedSku: string): ProductFormState {
  return {
    sku: suggestedSku,
    name: '',
    category: 'brownies',
    description: '',
    ingredients: '',
    allergens: '',
    weight: '',
    portionSize: '',
    originalPrice: '',
    offerPrice: '',
    productionCost: '',
    stockQuantity: '10',
    preparationTime: '',
    isAvailable: true,
    isFeatured: false,
    isTemporaryImage: false,
    images: [],
  };
}

function productToFormState(product: Product): ProductFormState {
  return {
    sku: product.id,
    name: product.name,
    category: product.category,
    description: product.description,
    ingredients: product.ingredients ?? '',
    allergens: product.allergens ?? '',
    weight: product.weight ?? '',
    portionSize: product.portionSize ?? '',
    originalPrice: product.originalPrice !== null ? String(product.originalPrice) : '',
    offerPrice: String(product.offerPrice),
    productionCost: product.productionCost !== null ? String(product.productionCost) : '',
    stockQuantity: String(product.stockQuantity),
    preparationTime: product.preparationTime ?? '',
    isAvailable: product.isAvailable,
    isFeatured: product.isFeatured,
    isTemporaryImage: product.isTemporaryImage,
    images: [...product.images],
  };
}

export function AdminProductsPage() {
  useDocumentTitle('Admin · Products');
  const {
    products,
    isLoading,
    error,
    refreshCatalog,
    createProduct,
    updateProduct,
    archiveProduct,
    removeProductSafely,
  } = useCatalog();

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [sortBy, setSortBy] = useState<SortKey>('sku');

  // Add/Edit modal state
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});
  const [modalError, setModalError] = useState<string | null>(null);
  const [manualImageUrl, setManualImageUrl] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);
  const [saving, setSaving] = useState(false);

  // Quick action & confirmation dialog state
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmActionState | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 4500);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = products.filter((p) => {
      const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && !p.isArchived && p.isActive) ||
        (statusFilter === 'archived' && (p.isArchived || !p.isActive)) ||
        (statusFilter === 'featured' && p.isFeatured && !p.isArchived) ||
        (statusFilter === 'sold-out' && (!p.isAvailable || p.stockQuantity === 0) && !p.isArchived);

      const matchesSearch =
        q === '' ||
        p.name.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);

      return matchesCategory && matchesStatus && matchesSearch;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'price-asc':
          return a.offerPrice - b.offerPrice;
        case 'price-desc':
          return b.offerPrice - a.offerPrice;
        case 'stock-asc':
          return a.stockQuantity - b.stockQuantity;
        case 'profit-desc': {
          const profA = calculateUnitGrossProfit(a.offerPrice, a.productionCost) ?? -Infinity;
          const profB = calculateUnitGrossProfit(b.offerPrice, b.productionCost) ?? -Infinity;
          return profB - profA;
        }
        case 'sku':
        default:
          return a.id.localeCompare(b.id);
      }
    });
  }, [products, searchQuery, categoryFilter, statusFilter, sortBy]);

  const openCreateModal = () => {
    const nextNumber = products.length + 1;
    const suggestedSku = `TSF-${String(nextNumber).padStart(3, '0')}`;
    setModalMode('create');
    setEditingProduct(null);
    setForm(createEmptyForm(suggestedSku));
    setFieldErrors({});
    setModalError(null);
    setManualImageUrl('');
  };

  const openEditModal = (product: Product) => {
    setModalMode('edit');
    setEditingProduct(product);
    setForm(productToFormState(product));
    setFieldErrors({});
    setModalError(null);
    setManualImageUrl('');
  };

  const closeModal = () => {
    setModalMode(null);
    setEditingProduct(null);
    setForm(null);
    setFieldErrors({});
    setModalError(null);
  };

  const handleFilesSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0 || !form) return;

    const files = Array.from(fileList);
    setUploadingImages(true);
    setModalError(null);

    try {
      const folderKey = editingProduct?.dbId ?? (form.sku || 'new-product');
      const uploadedUrls = await uploadProductImages(folderKey, files);

      setForm((prev) =>
        prev
          ? {
              ...prev,
              images: [
                ...prev.images.filter((url) => !url.startsWith('/images/')),
                ...uploadedUrls,
              ],
              isTemporaryImage: false,
            }
          : prev
      );
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to upload selected images.');
    } finally {
      setUploadingImages(false);
      event.target.value = '';
    }
  };

  const handleAddManualImageUrl = () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed || !form) return;
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://') && !trimmed.startsWith('/')) {
      setModalError('Image URL must start with https://, http://, or /.');
      return;
    }
    setModalError(null);
    setForm({
      ...form,
      images: [...form.images, trimmed],
      isTemporaryImage: trimmed.startsWith('/images/') ? form.isTemporaryImage : false,
    });
    setManualImageUrl('');
  };

  const handleSetPrimaryImage = (index: number) => {
    if (!form || index === 0) return;
    const next = [...form.images];
    const [picked] = next.splice(index, 1);
    next.unshift(picked);
    setForm({ ...form, images: next });
  };

  const handleRemoveImage = (index: number) => {
    if (!form) return;
    setForm({
      ...form,
      images: form.images.filter((_, idx) => idx !== index),
    });
  };

  const handleSaveForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;

    const skuErr = form.sku.trim() ? null : 'SKU is required.';
    const nameErr = form.name.trim().length >= 2 ? null : 'Product name must be at least 2 characters.';
    const descErr = form.description.trim().length >= 5 ? null : 'Description is required.';

    const offerCheck = validateNonNegativeNumber(form.offerPrice, 'Offer price', true);
    const originalCheck = validateNonNegativeNumber(form.originalPrice, 'Original price', false);
    const costCheck = validateNonNegativeNumber(form.productionCost, 'Production cost', false);
    const stockCheck = validateStockQuantity(form.stockQuantity);

    let originalCrossErr = originalCheck.error;
    if (
      !originalCrossErr &&
      originalCheck.value !== null &&
      offerCheck.value !== null &&
      originalCheck.value < offerCheck.value
    ) {
      originalCrossErr = 'Original price cannot be lower than offer price.';
    }

    const nextErrors: FormFieldErrors = {
      sku: skuErr,
      name: nameErr,
      description: descErr,
      offerPrice: offerCheck.error,
      originalPrice: originalCrossErr,
      productionCost: costCheck.error,
      stockQuantity: stockCheck.error,
    };

    setFieldErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setSaving(true);
    setModalError(null);

    try {
      const offerPriceNum = offerCheck.value!;
      const finalImages =
        form.images.length > 0 ? form.images : ['/images/hero-brownies.jpg'];
      const tempFlag =
        form.images.length === 0 ? true : form.isTemporaryImage;

      if (modalMode === 'create') {
        await createProduct({
          sku: form.sku,
          name: form.name,
          category: form.category,
          description: form.description,
          offerPrice: offerPriceNum,
          originalPrice: originalCheck.value,
          productionCost: costCheck.value,
          stockQuantity: stockCheck.value,
          isAvailable: form.isAvailable,
          isFeatured: form.isFeatured,
          ingredients: form.ingredients.trim() || null,
          allergens: form.allergens.trim() || null,
          weight: form.weight.trim() || null,
          portionSize: form.portionSize.trim() || null,
          preparationTime: form.preparationTime.trim() || null,
          images: finalImages,
          isTemporaryImage: tempFlag,
        });
        showToast(`Created "${form.name.trim()}" and synced to storefront.`);
      } else if (modalMode === 'edit' && editingProduct) {
        await updateProduct(editingProduct.dbId, {
          sku: form.sku,
          name: form.name,
          category: form.category,
          description: form.description,
          offerPrice: offerPriceNum,
          originalPrice: originalCheck.value,
          productionCost: costCheck.value,
          stockQuantity: stockCheck.value,
          isAvailable: form.isAvailable,
          isFeatured: form.isFeatured,
          ingredients: form.ingredients.trim() || null,
          allergens: form.allergens.trim() || null,
          weight: form.weight.trim() || null,
          portionSize: form.portionSize.trim() || null,
          preparationTime: form.preparationTime.trim() || null,
          images: finalImages,
          isTemporaryImage: tempFlag,
        });
        showToast(`Saved changes to "${form.name.trim()}".`);
      }

      closeModal();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFeatured = async (product: Product) => {
    setBusyProductId(product.dbId);
    try {
      await updateProduct(product.dbId, { isFeatured: !product.isFeatured });
      showToast(
        !product.isFeatured
          ? `"${product.name}" is now featured on the homepage.`
          : `"${product.name}" removed from homepage highlights.`
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleToggleAvailability = async (product: Product) => {
    setBusyProductId(product.dbId);
    try {
      const nextAvailable = !product.isAvailable;
      await updateProduct(product.dbId, { isAvailable: nextAvailable });
      showToast(
        nextAvailable
          ? `"${product.name}" marked Available.`
          : `"${product.name}" marked Sold Out.`
      );
    } finally {
      setBusyProductId(null);
    }
  };

  const handleExecuteConfirm = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      if (confirmState.type === 'archive') {
        await archiveProduct(confirmState.product.dbId, confirmState.nextArchived);
        showToast(
          confirmState.nextArchived
            ? `"${confirmState.product.name}" archived safely (historical orders preserved).`
            : `"${confirmState.product.name}" restored to active storefront.`
        );
      } else {
        const outcome = await removeProductSafely(confirmState.product.dbId);
        showToast(
          outcome === 'archived'
            ? `"${confirmState.product.name}" has historical orders, so it was safely archived instead of deleted.`
            : `"${confirmState.product.name}" permanently removed.`
        );
      }
      setConfirmState(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setConfirmBusy(false);
    }
  };

  // Live calculations inside the modal
  const liveOfferNum = Number(form?.offerPrice);
  const liveOriginalNum = form?.originalPrice.trim() ? Number(form.originalPrice) : null;
  const liveCostNum = form?.productionCost.trim() ? Number(form.productionCost) : null;
  const liveDiscount =
    form && !Number.isNaN(liveOfferNum)
      ? calculateDiscountPercentage(
          liveOriginalNum !== null && !Number.isNaN(liveOriginalNum) ? liveOriginalNum : null,
          liveOfferNum
        )
      : null;
  const liveUnitProfit =
    form && !Number.isNaN(liveOfferNum)
      ? calculateUnitGrossProfit(
          liveOfferNum,
          liveCostNum !== null && !Number.isNaN(liveCostNum) ? liveCostNum : null
        )
      : null;
  const liveMargin =
    form && !Number.isNaN(liveOfferNum)
      ? calculateProfitMarginPercentage(
          liveOfferNum,
          liveCostNum !== null && !Number.isNaN(liveCostNum) ? liveCostNum : null
        )
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Full Product Lifecycle ({products.length} Total)
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">
            Product Management
          </h2>
          <p className="mt-1 text-xs text-espresso/75">
            Add new brownies, upload multiple photos, manage costs &amp; profits, feature on
            homepage, or safely archive items while preserving historical orders.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button type="button" variant="secondary" size="sm" onClick={() => void refreshCatalog()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button type="button" variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Brownie / Product
          </Button>
        </div>
      </div>

      {toastMessage && (
        <Card surface="linen" className="flex items-center justify-between gap-3 p-4 text-xs text-espresso">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-caramel" />
            {toastMessage}
          </span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="text-espresso/60 hover:text-espresso cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </Card>
      )}

      {error && (
        <Card surface="linen" className="flex items-start gap-2.5 p-4 text-xs text-espresso">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
          <span>{error}</span>
        </Card>
      )}

      {/* Search, Category Filter, Status Filter & Sorting */}
      <Card surface="linen" className="space-y-4 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-espresso/55" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by SKU, name, or description..."
              aria-label="Search admin products"
              className="w-full rounded-xl border border-espresso/20 bg-ivory py-2.5 pr-4 pl-10 text-sm text-espresso placeholder:text-espresso/45 focus:border-caramel focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as CategoryFilter)}
              aria-label="Filter by category"
              className="w-full rounded-xl border border-espresso/20 bg-ivory px-3.5 py-2.5 text-sm text-espresso focus:border-caramel focus:outline-none cursor-pointer"
            >
              <option value="all">Category: All</option>
              <option value="brownies">Brownies</option>
              <option value="blondies">Blondies</option>
              <option value="assorted-boxes">Assorted Boxes</option>
            </select>
          </div>

          <div className="relative md:col-span-4">
            <ArrowUpDown className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-espresso/55" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort products"
              className="w-full rounded-xl border border-espresso/20 bg-ivory py-2.5 pr-4 pl-10 text-sm text-espresso focus:border-caramel focus:outline-none cursor-pointer"
            >
              <option value="sku">Sort: SKU Order</option>
              <option value="name">Sort: Name (A–Z)</option>
              <option value="price-asc">Offer Price: Low to High</option>
              <option value="price-desc">Offer Price: High to Low</option>
              <option value="stock-asc">Stock: Low to High</option>
              <option value="profit-desc">Unit Profit: High to Low</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-espresso/10 pt-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { label: 'Active', value: 'active' },
                { label: 'Featured', value: 'featured' },
                { label: 'Sold Out', value: 'sold-out' },
                { label: 'Archived', value: 'archived' },
                { label: 'All', value: 'all' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer',
                  statusFilter === tab.value
                    ? 'bg-caramel text-ink-button'
                    : 'border border-espresso/15 bg-ivory text-ink-button hover:bg-ivory/80'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-espresso/75">
            Showing <strong className="text-espresso">{filteredProducts.length}</strong> products
          </span>
        </div>
      </Card>

      {/* Product List */}
      {isLoading ? (
        <Skeleton className="h-72 w-full rounded-2xl" />
      ) : filteredProducts.length === 0 ? (
        <Card surface="linen" className="p-10 text-center text-sm text-espresso/75">
          No products match the selected search or status filter.
        </Card>
      ) : (
        <Card surface="linen" padded={false} className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-sm">
              <thead className="border-b border-espresso/12 bg-espresso/5 text-xs font-semibold tracking-wider text-espresso/80 uppercase">
                <tr>
                  <th className="px-4 py-4">Product</th>
                  <th className="px-4 py-4">Pricing &amp; Discount</th>
                  <th className="px-4 py-4">Cost &amp; Gross Profit</th>
                  <th className="px-4 py-4">Stock &amp; Status</th>
                  <th className="px-4 py-4">Homepage</th>
                  <th className="px-4 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso/10 bg-ivory">
                {filteredProducts.map((product) => {
                  const discountPct = calculateDiscountPercentage(
                    product.originalPrice,
                    product.offerPrice
                  );
                  const unitProfit = calculateUnitGrossProfit(
                    product.offerPrice,
                    product.productionCost
                  );
                  const marginPct = calculateProfitMarginPercentage(
                    product.offerPrice,
                    product.productionCost
                  );
                  const isBusy = busyProductId === product.dbId;

                  return (
                    <tr
                      key={product.dbId}
                      className={cn(
                        'transition hover:bg-linen/40',
                        product.isArchived && 'opacity-70'
                      )}
                    >
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-espresso/10">
                            <ImageWithSkeleton
                              src={product.images[0]}
                              alt={product.name}
                              wrapperClassName="h-full w-full"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] font-semibold text-caramel">
                                {product.id}
                              </span>
                              <Badge tone="linen">{formatCategoryLabel(product.category)}</Badge>
                              {product.isArchived && <Badge tone="espresso">Archived</Badge>}
                            </div>
                            <p className="mt-0.5 font-medium text-espresso">{product.name}</p>
                            <p className="text-[11px] text-espresso/60">
                              {product.images.length} photo{product.images.length === 1 ? '' : 's'}
                              {product.weight ? ` · ${product.weight}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-baseline gap-2">
                          <span className="font-serif text-base font-semibold text-espresso">
                            {formatCurrency(product.offerPrice)}
                          </span>
                          {discountPct !== null && (
                            <Badge tone="caramel">{discountPct}% off</Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-espresso/60">
                          {product.originalPrice !== null
                            ? `Orig: ${formatCurrency(product.originalPrice)}`
                            : 'Orig: Unconfirmed'}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        {unitProfit !== null ? (
                          <div>
                            <p className="font-serif text-base font-semibold text-espresso">
                              {formatCurrency(unitProfit)}{' '}
                              <span className="font-sans text-xs font-normal text-caramel">
                                ({marginPct}%)
                              </span>
                            </p>
                            <p className="text-[11px] text-espresso/60">
                              Cost: {formatCurrency(product.productionCost!)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-espresso/55">Cost not set</span>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            disabled={isBusy || product.isArchived}
                            onClick={() => void handleToggleAvailability(product)}
                            className={cn(
                              'inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-medium transition cursor-pointer disabled:opacity-50',
                              product.isAvailable && product.stockQuantity > 0
                                ? 'border-caramel/40 bg-caramel/15 text-espresso hover:bg-caramel/25'
                                : 'border-espresso/20 bg-linen text-espresso hover:bg-linen/80'
                            )}
                          >
                            {product.isAvailable && product.stockQuantity > 0
                              ? `Available (${product.stockQuantity})`
                              : `Sold Out (${product.stockQuantity})`}
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <button
                          type="button"
                          disabled={isBusy || product.isArchived}
                          onClick={() => void handleToggleFeatured(product)}
                          aria-label={`Toggle featured status for ${product.name}`}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition cursor-pointer disabled:opacity-45',
                            product.isFeatured
                              ? 'border-caramel bg-caramel text-ink-button'
                              : 'border-espresso/15 bg-linen/70 text-espresso hover:bg-linen'
                          )}
                        >
                          <Star
                            className={cn('h-3.5 w-3.5', product.isFeatured && 'fill-ink-button')}
                          />
                          {product.isFeatured ? 'Featured' : 'Standard'}
                        </button>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            onClick={() => openEditModal(product)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setConfirmState({
                                type: 'archive',
                                product,
                                nextArchived: !product.isArchived,
                              })
                            }
                          >
                            {product.isArchived ? (
                              <>
                                <ArchiveRestore className="h-3.5 w-3.5" />
                                Restore
                              </>
                            ) : (
                              <>
                                <Archive className="h-3.5 w-3.5" />
                                Archive
                              </>
                            )}
                          </Button>
                          <button
                            type="button"
                            aria-label={`Remove ${product.name}`}
                            onClick={() => setConfirmState({ type: 'remove', product })}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-espresso/15 text-espresso/70 hover:bg-linen hover:text-espresso cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add / Edit Product Modal */}
      {modalMode && form && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/55 p-4 backdrop-blur-xs"
        >
          <Card
            surface="ivory"
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto p-6 sm:p-8 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-espresso/12 pb-4">
              <div>
                <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
                  {modalMode === 'create' ? 'New Menu Addition' : `Editing ${editingProduct?.id}`}
                </p>
                <h3 id="product-modal-title" className="font-serif text-2xl font-semibold text-espresso">
                  {modalMode === 'create' ? 'Add New Brownie / Product' : 'Edit Product Details'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-espresso/15 text-espresso hover:bg-linen cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-espresso/25 bg-linen p-3.5 text-xs text-espresso"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveForm(e)} noValidate className="mt-5 space-y-5">
              {/* Identity */}
              <div className="grid gap-4 sm:grid-cols-12">
                <div className="sm:col-span-3">
                  <Input
                    label="SKU"
                    placeholder="TSF-012"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    error={fieldErrors.sku}
                    required
                  />
                </div>
                <div className="sm:col-span-5">
                  <Input
                    label="Product Name"
                    placeholder="Salted Caramel Fudge Brownie"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    error={fieldErrors.name}
                    required
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-4">
                  <label className="block text-xs font-medium tracking-wide text-espresso">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as ProductCategory })
                    }
                    className="w-full rounded-xl border border-espresso/20 bg-ivory px-3.5 py-2.5 text-sm text-espresso focus:border-caramel focus:outline-none"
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
                placeholder="Describe texture, chocolate profile, and baking style..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                error={fieldErrors.description}
                required
              />

              {/* Pricing, Cost & Live Metrics */}
              <div className="space-y-3 rounded-2xl border border-espresso/12 bg-linen/70 p-4">
                <div className="grid gap-4 sm:grid-cols-4">
                  <Input
                    label="Original Price (₹)"
                    type="number"
                    min={0}
                    step="1"
                    placeholder="Optional"
                    value={form.originalPrice}
                    onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
                    error={fieldErrors.originalPrice}
                  />
                  <Input
                    label="Offer Price (₹)"
                    type="number"
                    min={0}
                    step="1"
                    placeholder="250"
                    value={form.offerPrice}
                    onChange={(e) => setForm({ ...form, offerPrice: e.target.value })}
                    error={fieldErrors.offerPrice}
                    required
                  />
                  <Input
                    label="Production Cost (₹)"
                    type="number"
                    min={0}
                    step="1"
                    placeholder="Optional"
                    value={form.productionCost}
                    onChange={(e) => setForm({ ...form, productionCost: e.target.value })}
                    error={fieldErrors.productionCost}
                  />
                  <Input
                    label="Stock Quantity"
                    type="number"
                    min={0}
                    step="1"
                    value={form.stockQuantity}
                    onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
                    error={fieldErrors.stockQuantity}
                    required
                  />
                </div>

                {/* Live Calculated Discount & Gross Profit Preview */}
                <div className="flex flex-wrap items-center gap-4 border-t border-espresso/10 pt-3 text-xs text-espresso">
                  <span>
                    Auto Discount:{' '}
                    <strong>{liveDiscount !== null ? `${liveDiscount}% OFF` : '—'}</strong>
                  </span>
                  <span>
                    Est. Gross Profit / Unit:{' '}
                    <strong>
                      {liveUnitProfit !== null
                        ? `${formatCurrency(liveUnitProfit)} (${liveMargin ?? 0}% margin)`
                        : 'Enter production cost'}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Specs: Weight, Portion, Prep Time, Ingredients, Allergens */}
              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Weight"
                  placeholder="e.g. 120g"
                  value={form.weight}
                  onChange={(e) => setForm({ ...form, weight: e.target.value })}
                />
                <Input
                  label="Portion Size"
                  placeholder="e.g. 1 Square / Box of 4"
                  value={form.portionSize}
                  onChange={(e) => setForm({ ...form, portionSize: e.target.value })}
                />
                <Input
                  label="Preparation Time"
                  placeholder="e.g. 4–6 hours"
                  value={form.preparationTime}
                  onChange={(e) => setForm({ ...form, preparationTime: e.target.value })}
                />
              </div>

              <Textarea
                label="Ingredients"
                rows={2}
                placeholder="List confirmed baking ingredients..."
                value={form.ingredients}
                onChange={(e) => setForm({ ...form, ingredients: e.target.value })}
              />

              <Input
                label="Allergen Information"
                placeholder="e.g. Contains dairy, gluten, tree nuts"
                value={form.allergens}
                onChange={(e) => setForm({ ...form, allergens: e.target.value })}
              />

              {/* Multi-Image Upload & Gallery Manager */}
              <div className="space-y-3 rounded-2xl border border-espresso/12 bg-linen/55 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-espresso">
                      Product Images ({form.images.length})
                    </p>
                    <p className="text-[11px] text-espresso/70">
                      Upload multiple JPEG, PNG, or WebP photos (max 5 MB each) to Firebase Storage.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2 rounded-full bg-caramel px-4 py-2 text-xs font-medium text-ink-button transition hover:bg-[#AE865E] cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingImages ? 'Uploading...' : 'Upload Multiple Images'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleFilesSelected(e)}
                      disabled={uploadingImages}
                      className="sr-only"
                    />
                  </label>
                </div>

                {form.images.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {form.images.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="group relative overflow-hidden rounded-xl border border-espresso/15 bg-ivory"
                      >
                        <ImageWithSkeleton
                          src={imgUrl}
                          alt={`Preview ${idx + 1}`}
                          wrapperClassName="aspect-square w-full"
                        />
                        <div className="flex items-center justify-between gap-1 border-t border-espresso/10 p-1.5 text-[10px]">
                          {idx === 0 ? (
                            <span className="font-semibold text-caramel">Primary</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetPrimaryImage(idx)}
                              className="font-medium text-espresso underline cursor-pointer"
                            >
                              Make Primary
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Remove image ${idx + 1}`}
                            onClick={() => handleRemoveImage(idx)}
                            className="text-espresso/70 hover:text-espresso cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={manualImageUrl}
                    onChange={(e) => setManualImageUrl(e.target.value)}
                    placeholder="Or paste an image URL..."
                    className="flex-1 rounded-xl border border-espresso/20 bg-ivory px-3.5 py-2 text-xs text-espresso placeholder:text-espresso/45 focus:border-caramel focus:outline-none"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleAddManualImageUrl}
                  >
                    Add URL
                  </Button>
                </div>
              </div>

              {/* Availability, Homepage Feature & Temporary Flag */}
              <div className="flex flex-wrap gap-6 pt-1 text-xs font-medium text-espresso">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isAvailable}
                    onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                    className="h-4 w-4 accent-caramel"
                  />
                  Available for Purchase (Uncheck to mark Sold Out)
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                    className="h-4 w-4 accent-caramel"
                  />
                  Feature on Homepage
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isTemporaryImage}
                    onChange={(e) => setForm({ ...form, isTemporaryImage: e.target.checked })}
                    className="h-4 w-4 accent-caramel"
                  />
                  Temporary Image Notice
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-espresso/12 pt-4">
                <Button type="button" variant="outline" size="md" onClick={closeModal}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={saving || uploadingImages}
                >
                  {saving
                    ? 'Saving to Firebase...'
                    : modalMode === 'create'
                      ? 'Create Product'
                      : 'Save Product Changes'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Confirmation Dialog for Archive / Restore / Safe Remove */}
      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.type === 'archive'
            ? confirmState.nextArchived
              ? `Archive "${confirmState.product.name}"?`
              : `Restore "${confirmState.product.name}"?`
            : `Remove "${confirmState?.product.name ?? ''}"?`
        }
        description={
          confirmState?.type === 'archive'
            ? confirmState.nextArchived
              ? 'Archiving hides this product from the customer storefront while preserving all historical order records.'
              : 'Restoring makes this product visible again on the customer storefront.'
            : 'If this product appears in any historical customer order, it will be safely archived instead of deleted so past order records remain intact.'
        }
        confirmLabel={
          confirmState?.type === 'archive'
            ? confirmState.nextArchived
              ? 'Archive Product'
              : 'Restore Product'
            : 'Confirm Removal'
        }
        busy={confirmBusy}
        onConfirm={() => void handleExecuteConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
