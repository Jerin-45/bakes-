import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ImageWithSkeleton } from '@/components/common';
import { Badge, Button, Card, Container, Divider, SectionHeading } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { formatCategoryLabel, formatCurrency } from '@shared/lib/formatters';
import { isFirebaseConfigured } from '@shared/lib/firebase';
import {
  validateCartWithBackend,
  type BackendCartPricing,
} from '@shared/services/promotionsService';

export function CartPage() {
  useDocumentTitle('Your Order Bag');
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, updateQuantity, removeItem, clearCart } = useCart();
  const { products } = useCatalog();

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [backendPricing, setBackendPricing] = useState<BackendCartPricing | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const detailedItems = items
    .map((entry) => {
      const product = products.find((p) => p.dbId === entry.productId);
      return product ? { ...entry, product } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const fallbackSubtotal = detailedItems.reduce(
    (sum, item) => sum + item.product.offerPrice * item.quantity,
    0
  );

  const runBackendPricing = useCallback(
    async (codeToValidate: string | null) => {
      if (!user || !isFirebaseConfigured || detailedItems.length === 0) {
        setBackendPricing(null);
        return;
      }

      setValidatingCoupon(true);
      try {
        const res = await validateCartWithBackend(codeToValidate);
        if (codeToValidate && !res.valid) {
          setCouponFeedback({ type: 'error', text: res.message });
          setAppliedCoupon(null);
          // Re-price without invalid coupon so automatic offers still show
          const cleanRes = await validateCartWithBackend(null);
          setBackendPricing(cleanRes);
        } else {
          setBackendPricing(res);
          if (codeToValidate && res.valid) {
            setCouponFeedback({ type: 'success', text: res.message });
          }
        }
      } catch (err) {
        setCouponFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to validate pricing on server.',
        });
      } finally {
        setValidatingCoupon(false);
      }
    },
    [user, detailedItems.length]
  );

  useEffect(() => {
    void runBackendPricing(appliedCoupon);
  }, [runBackendPricing, appliedCoupon, items]);

  const handleApplyCoupon = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCouponFeedback(null);
    const cleaned = couponInput.trim().toUpperCase();
    if (!cleaned) {
      setCouponFeedback({ type: 'error', text: 'Enter a coupon code to apply.' });
      return;
    }
    setAppliedCoupon(cleaned);
    await runBackendPricing(cleaned);
  };

  const handleRemoveCoupon = async () => {
    setCouponInput('');
    setAppliedCoupon(null);
    setCouponFeedback(null);
    await runBackendPricing(null);
  };

  const displaySubtotal = backendPricing ? backendPricing.subtotal : fallbackSubtotal;
  const displayDiscount = backendPricing ? backendPricing.discountAmount : 0;
  const displayDelivery = backendPricing ? backendPricing.deliveryFee : 0;
  const displayTotal = backendPricing ? backendPricing.finalTotal : fallbackSubtotal;

  return (
    <div className="py-12 sm:py-16">
      <Container size="default" className="space-y-8">
        <SectionHeading
          eyebrow="Order Bag"
          title="Your Sweet Fix Selection"
          description="Prices, active offers, and coupon codes are verified securely by Firebase Cloud Functions."
        />

        {detailedItems.length === 0 ? (
          <Card surface="linen" className="flex flex-col items-center py-14 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ivory text-caramel shadow-xs">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <h2 className="mt-5 font-serif text-2xl font-semibold text-espresso">
              Your bake bag is currently empty
            </h2>
            <p className="mt-2 max-w-md text-sm text-espresso/75">
              Browse our brownies, blondies, and assorted brownie boxes to build your order.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button to="/menu" variant="primary">
                Browse Menu
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button to="/boxes" variant="outline">
                Explore Assorted Boxes
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              {detailedItems.map(({ product, quantity }) => (
                <Card
                  key={product.id}
                  surface="ivory"
                  className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4">
                    <Link
                      to={`/product/${product.slug}`}
                      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-espresso/10"
                    >
                      <ImageWithSkeleton
                        src={product.images[0]}
                        alt={product.name}
                        wrapperClassName="h-full w-full"
                      />
                    </Link>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="linen">{formatCategoryLabel(product.category)}</Badge>
                        <span className="font-mono text-[11px] text-espresso/60">{product.id}</span>
                      </div>
                      <Link
                        to={`/product/${product.slug}`}
                        className="font-serif text-lg font-semibold text-espresso hover:text-caramel"
                      >
                        {product.name}
                      </Link>
                      <p className="text-xs text-espresso/70">
                        {formatCurrency(product.offerPrice)} each
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-espresso/10 pt-3 sm:border-t-0 sm:pt-0">
                    <div className="inline-flex items-center rounded-full border border-espresso/20 bg-linen/60">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${product.name}`}
                        onClick={() => void updateQuantity(product.dbId, quantity - 1)}
                        className="inline-flex h-8 w-8 items-center justify-center text-espresso hover:text-caramel cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-8 text-center text-xs font-semibold text-espresso">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${product.name}`}
                        onClick={() =>
                          void updateQuantity(
                            product.dbId,
                            Math.min(product.stockQuantity, quantity + 1)
                          )
                        }
                        className="inline-flex h-8 w-8 items-center justify-center text-espresso hover:text-caramel cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <span className="font-serif text-lg font-semibold text-espresso">
                      {formatCurrency(product.offerPrice * quantity)}
                    </span>

                    <button
                      type="button"
                      aria-label={`Remove ${product.name}`}
                      onClick={() => void removeItem(product.dbId)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-espresso/60 transition hover:bg-linen hover:text-espresso cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </Card>
              ))}

              <div className="flex justify-end">
                <Button type="button" variant="ghost" size="sm" onClick={() => void clearCart()}>
                  Clear Bag
                </Button>
              </div>
            </div>

            <Card surface="linen" className="h-fit space-y-5 lg:col-span-4">
              <h2 className="font-serif text-2xl font-semibold text-espresso">Order Summary</h2>

              {/* Coupon Input */}
              <form onSubmit={(e) => void handleApplyCoupon(e)} className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-espresso">
                  <Ticket className="h-3.5 w-3.5 text-caramel" />
                  Apply Coupon Code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="e.g. SWEETFIX15"
                    className="min-w-0 flex-1 rounded-xl border border-espresso/20 bg-ivory px-3 py-2 font-mono text-xs text-espresso placeholder:font-sans placeholder:text-espresso/45 focus:border-caramel focus:outline-none"
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={validatingCoupon}
                  >
                    {validatingCoupon ? '...' : 'Apply'}
                  </Button>
                </div>

                {appliedCoupon && backendPricing?.appliedCouponCode && (
                  <div className="flex items-center justify-between rounded-lg bg-ivory px-3 py-1.5 text-xs">
                    <span className="font-mono font-semibold text-caramel">
                      {backendPricing.appliedCouponCode} applied
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveCoupon()}
                      aria-label="Remove coupon"
                      className="text-espresso/60 hover:text-espresso cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {couponFeedback && (
                  <p
                    className={
                      couponFeedback.type === 'success'
                        ? 'flex items-start gap-1.5 text-xs font-medium text-caramel'
                        : 'flex items-start gap-1.5 text-xs font-medium text-espresso'
                    }
                  >
                    {couponFeedback.type === 'success' ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-caramel" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-caramel" />
                    )}
                    <span>{couponFeedback.text}</span>
                  </p>
                )}
              </form>

              <Divider />

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-espresso/80">
                  <span>Subtotal</span>
                  <span className="font-medium text-espresso">{formatCurrency(displaySubtotal)}</span>
                </div>

                {displayDiscount > 0 && (
                  <div className="flex justify-between text-caramel font-medium">
                    <span className="inline-flex items-center gap-1">
                      <Tag className="h-3.5 w-3.5" />
                      {backendPricing?.appliedCouponCode ??
                        backendPricing?.appliedOfferTitle ??
                        'Offer Discount'}
                    </span>
                    <span>− {formatCurrency(displayDiscount)}</span>
                  </div>
                )}

                <div className="flex justify-between text-espresso/80">
                  <span>
                    Delivery{' '}
                    {backendPricing?.deliveryZoneName
                      ? `(${backendPricing.deliveryZoneName})`
                      : ''}
                  </span>
                  <span className="text-xs text-espresso/75">
                    {backendPricing?.freeDelivery
                      ? 'Free Delivery Applied'
                      : displayDelivery > 0
                        ? formatCurrency(displayDelivery)
                        : 'Select delivery / pickup at checkout'}
                  </span>
                </div>
              </div>

              <Divider />

              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-espresso">Backend-Verified Total</span>
                <span className="font-serif text-2xl font-semibold text-espresso">
                  {formatCurrency(displayTotal)}
                </span>
              </div>

              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onClick={() =>
                  navigate('/checkout', { state: { couponCode: appliedCoupon ?? '' } })
                }
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Card>
          </div>
        )}
      </Container>
    </div>
  );
}
