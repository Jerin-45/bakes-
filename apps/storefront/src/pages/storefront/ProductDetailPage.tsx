import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Minus,
  Package,
  Plus,
  Scale,
  ShoppingBag,
  Zap,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ImageWithSkeleton, ProductCard } from '@/components/common';
import { Badge, Button, Card, Container, Divider, SectionHeading, Skeleton } from '@shared/components/ui';
import { useCart } from '@/context/CartContext';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { cn } from '@shared/lib/cn';
import {
  calculateDiscountPercentage,
  formatCategoryLabel,
  formatCurrency,
} from '@shared/lib/formatters';
import { fetchProductBySlug } from '@shared/services/catalogService';
import type { Product } from '@shared/types';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { products, isLoading: catalogLoading, isConfigured } = useCatalog();
  const { addItem } = useCart();

  const cachedProduct =
    products.find((item) => item.isActive && !item.isArchived && item.slug === slug) ?? null;
  const [fetchedProduct, setFetchedProduct] = useState<Product | null>(null);
  const [singleLoading, setSingleLoading] = useState(false);

  const product = cachedProduct ?? fetchedProduct;

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);

  useDocumentTitle(product ? product.name : 'Bake Details');

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
    setAddedNotice(false);

    if (!cachedProduct && slug && isConfigured) {
      setSingleLoading(true);
      fetchProductBySlug(slug)
        .then((res) => setFetchedProduct(res))
        .catch(() => setFetchedProduct(null))
        .finally(() => setSingleLoading(false));
    }
  }, [slug, cachedProduct, isConfigured]);

  if (catalogLoading || singleLoading) {
    return (
      <Container size="wide" className="py-12 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          <Skeleton className="aspect-square w-full rounded-3xl lg:col-span-6" />
          <div className="space-y-4 lg:col-span-6">
            <Skeleton className="h-8 w-40 rounded-full" />
            <Skeleton className="h-12 w-3/4 rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        </div>
      </Container>
    );
  }

  if (!product) {
    return (
      <Container className="py-20 text-center">
        <div className="mx-auto max-w-md space-y-4">
          <h1 className="font-serif text-3xl font-semibold text-espresso">Bake Not Found</h1>
          <p className="text-sm text-espresso/75">
            {isConfigured
              ? 'This item could not be found in our Cloud Firestore catalogue.'
              : 'Connect Firebase in .env.local and run the Firestore seed script to view live products.'}
          </p>
          <Button to="/menu" variant="primary">
            Back to Full Menu
          </Button>
        </div>
      </Container>
    );
  }

  const inStock = product.isAvailable && product.stockQuantity > 0;
  const maxQty = Math.max(1, product.stockQuantity);
  const discountPct = calculateDiscountPercentage(product.originalPrice, product.offerPrice);
  const activeImage = product.images[selectedImageIdx] ?? product.images[0] ?? '/images/hero-brownies.jpg';

  const relatedProducts = products
    .filter(
      (item) =>
        item.isActive &&
        !item.isArchived &&
        item.dbId !== product.dbId &&
        item.category === product.category
    )
    .slice(0, 3);

  const handleAddToCart = () => {
    if (!inStock) return;
    void addItem(product.dbId, quantity);
    setAddedNotice(true);
  };

  const handleBuyNow = async () => {
    if (!inStock) return;
    await addItem(product.dbId, quantity);
    navigate('/checkout');
  };

  return (
    <div className="py-10 sm:py-16">
      <Container size="wide" className="space-y-14">
        <div className="space-y-8">
          <Link
            to="/menu"
            className="inline-flex items-center gap-2 text-xs font-medium tracking-wider text-espresso/75 uppercase transition hover:text-espresso"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Menu Catalogue
          </Link>

          <div className="grid gap-10 lg:grid-cols-12">
            {/* Left Column: Multi-Image Gallery */}
            <div className="space-y-4 lg:col-span-6">
              <div className="relative aspect-square overflow-hidden rounded-3xl border border-espresso/12 bg-linen shadow-[var(--shadow-elevated)]">
                <ImageWithSkeleton
                  src={activeImage}
                  alt={product.name}
                  loading="eager"
                  wrapperClassName="h-full w-full"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/45 via-transparent to-transparent" />

                <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="ivory">{formatCategoryLabel(product.category)}</Badge>
                  {discountPct !== null ? (
                    <Badge tone="caramel">{discountPct}% Off</Badge>
                  ) : (
                    <Badge tone="espresso">Opening Offer</Badge>
                  )}
                </div>

                {product.isTemporaryImage && (
                  <div className="absolute right-4 bottom-4 left-4 flex items-center gap-2 rounded-xl border border-ivory/20 bg-espresso/85 px-3.5 py-2 text-[11px] text-linen backdrop-blur-sm">
                    <Camera className="h-3.5 w-3.5 shrink-0 text-caramel" />
                    <span>
                      Temporary product photograph — original bakery photography coming soon.
                    </span>
                  </div>
                )}
              </div>

              {product.images.length > 1 && (
                <div className="flex flex-wrap gap-3">
                  {product.images.map((imgUrl, idx) => (
                    <button
                      key={`${product.id}-img-${idx}`}
                      type="button"
                      onClick={() => setSelectedImageIdx(idx)}
                      aria-label={`View photo ${idx + 1} of ${product.name}`}
                      className={cn(
                        'h-20 w-20 overflow-hidden rounded-xl border-2 transition cursor-pointer',
                        selectedImageIdx === idx
                          ? 'border-caramel ring-2 ring-caramel/25'
                          : 'border-espresso/15 opacity-75 hover:opacity-100'
                      )}
                    >
                      <ImageWithSkeleton
                        src={imgUrl}
                        alt={`${product.name} preview ${idx + 1}`}
                        wrapperClassName="h-full w-full"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Specifications & Actions */}
            <div className="flex flex-col space-y-6 lg:col-span-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-espresso/15 bg-linen px-2.5 py-0.5 font-mono text-xs font-medium text-espresso">
                    ID: {product.id}
                  </span>
                  <Badge tone={inStock ? 'caramel' : 'linen'}>
                    {inStock ? `In Stock · ${product.stockQuantity} available` : 'Currently Unavailable'}
                  </Badge>
                  {product.tags.map((tag) => (
                    <Badge key={tag} tone="linen">
                      {tag}
                    </Badge>
                  ))}
                </div>

                <h1 className="font-serif text-3xl font-semibold leading-tight text-espresso sm:text-4xl">
                  {product.name}
                </h1>

                <p className="text-sm leading-relaxed text-espresso/80 sm:text-base">
                  {product.description}
                </p>
              </div>

              {/* Pricing Card */}
              <Card surface="linen" className="space-y-2 p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-serif text-3xl font-semibold text-espresso sm:text-4xl">
                      {formatCurrency(product.offerPrice)}
                    </span>
                    {product.originalPrice !== null && product.originalPrice > product.offerPrice ? (
                      <>
                        <span className="text-base text-espresso/55 line-through">
                          {formatCurrency(product.originalPrice)}
                        </span>
                        <Badge tone="caramel">Save {discountPct}%</Badge>
                      </>
                    ) : (
                      <Badge tone="ivory">Opening Offer Price</Badge>
                    )}
                  </div>
                  <span className="text-xs font-medium text-espresso/70">
                    {product.originalPrice !== null
                      ? `Original price: ${formatCurrency(product.originalPrice)}`
                      : 'Original price: Pending confirmation'}
                  </span>
                </div>
              </Card>

              {/* Quantity Selector, Add to Cart & Buy Now */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-xs font-semibold tracking-wider text-espresso uppercase">
                    Quantity
                  </span>
                  <div className="inline-flex items-center rounded-full border border-espresso/25 bg-ivory">
                    <button
                      type="button"
                      disabled={!inStock || quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="inline-flex h-10 w-10 items-center justify-center text-espresso transition hover:text-caramel disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-10 text-center text-sm font-semibold text-espresso">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      disabled={!inStock || quantity >= maxQty}
                      onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                      aria-label="Increase quantity"
                      className="inline-flex h-10 w-10 items-center justify-center text-espresso transition hover:text-caramel disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <span className="text-xs text-espresso/70">
                    Subtotal:{' '}
                    <strong className="text-espresso">
                      {formatCurrency(product.offerPrice * quantity)}
                    </strong>
                  </span>
                </div>

                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    disabled={!inStock}
                    onClick={handleAddToCart}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Add to Cart
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    disabled={!inStock}
                    onClick={() => void handleBuyNow()}
                  >
                    <Zap className="h-4 w-4" />
                    Buy Now
                  </Button>
                </div>

                {addedNotice && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-caramel/35 bg-caramel/12 px-4 py-3 text-xs text-espresso">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-caramel" />
                      Added {quantity} × {product.name} to your bag.
                    </span>
                    <Link
                      to="/cart"
                      className="font-semibold text-espresso underline decoration-caramel underline-offset-4 hover:text-caramel"
                    >
                      View Cart
                    </Link>
                  </div>
                )}
              </div>

              <Divider />

              {/* Product Specifications */}
              <div className="grid gap-4 sm:grid-cols-2">
                <Card surface="ivory" className="space-y-1.5 p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-caramel uppercase">
                    <Scale className="h-3.5 w-3.5" />
                    Weight &amp; Portion Size
                  </p>
                  <p className="text-sm font-medium text-espresso">
                    {product.weight || product.portionSize
                      ? [product.weight, product.portionSize].filter(Boolean).join(' · ')
                      : 'Pending baker confirmation'}
                  </p>
                </Card>

                <Card surface="ivory" className="space-y-1.5 p-4">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-caramel uppercase">
                    <Clock className="h-3.5 w-3.5" />
                    Preparation Time
                  </p>
                  <p className="text-sm font-medium text-espresso">
                    {product.preparationTime ?? 'Confirmed at order scheduling'}
                  </p>
                </Card>

                <Card surface="ivory" className="space-y-1.5 p-4 sm:col-span-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-caramel uppercase">
                    <Package className="h-3.5 w-3.5" />
                    Ingredients
                  </p>
                  <p className="text-sm leading-relaxed text-espresso/80">
                    {product.ingredients ??
                      'Ingredients list not yet finalized — editable by the bakery admin prior to dispatch.'}
                  </p>
                </Card>

                <Card surface="ivory" className="space-y-1.5 p-4 sm:col-span-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-caramel uppercase">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Allergen Information
                  </p>
                  <p className="text-sm leading-relaxed text-espresso/80">
                    {product.allergens ??
                      'Allergen details pending baker confirmation. Please contact our kitchen before ordering if you have severe food allergies.'}
                  </p>
                </Card>
              </div>
            </div>
          </div>
        </div>

        {relatedProducts.length > 0 && (
          <div className="space-y-8 border-t border-espresso/12 pt-12">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <SectionHeading
                eyebrow="More From This Category"
                title={`More ${formatCategoryLabel(product.category)}`}
              />
              <Button
                to={`/menu?category=${product.category}`}
                variant="outline"
                size="sm"
                className="self-start sm:self-auto"
              >
                View All {formatCategoryLabel(product.category)}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {relatedProducts.map((rel, idx) => (
                <ProductCard key={rel.dbId} product={rel} index={idx} />
              ))}
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
