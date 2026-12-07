import { useState } from 'react';
import { ArrowRight, CheckCircle2, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ImageWithSkeleton } from '@/components/common';
import { Badge, Button, Card, Container, Divider, SectionHeading } from '@/components/ui';
import { useCart } from '@/context/CartContext';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatCategoryLabel, formatCurrency } from '@/lib/formatters';

export function CartPage() {
  useDocumentTitle('Your Order Bag');
  const { items, updateQuantity, removeItem, clearCart } = useCart();
  const { products } = useCatalog();
  const [checkoutNotice, setCheckoutNotice] = useState(false);

  const detailedItems = items
    .map((entry) => {
      const product = products.find((p) => p.id === entry.productId);
      return product ? { ...entry, product } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotal = detailedItems.reduce(
    (sum, item) => sum + item.product.offerPrice * item.quantity,
    0
  );

  return (
    <div className="py-12 sm:py-16">
      <Container size="default" className="space-y-8">
        <SectionHeading
          eyebrow="Order Bag"
          title="Your Sweet Fix Selection"
          description="Review your opening-offer bakes and quantities. Online payment & checkout will connect in the upcoming phase."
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
              Browse our 11 opening-offer brownies, blondies, and assorted brownie boxes to build
              your order.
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
                        <span className="text-[11px] font-mono text-espresso/60">{product.id}</span>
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
                        onClick={() => updateQuantity(product.id, quantity - 1)}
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
                          updateQuantity(product.id, Math.min(product.stockQuantity, quantity + 1))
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
                      onClick={() => removeItem(product.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-espresso/60 transition hover:bg-linen hover:text-espresso cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </Card>
              ))}

              <div className="flex justify-end">
                <Button type="button" variant="ghost" size="sm" onClick={clearCart}>
                  Clear Bag
                </Button>
              </div>
            </div>

            <Card surface="linen" className="h-fit space-y-5 lg:col-span-4">
              <h2 className="font-serif text-2xl font-semibold text-espresso">Order Summary</h2>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-espresso/80">
                  <span>Opening-Offer Subtotal</span>
                  <span className="font-medium text-espresso">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-espresso/80">
                  <span>Delivery / Pickup</span>
                  <span className="text-xs text-espresso/65">Calculated at checkout</span>
                </div>
              </div>
              <Divider />
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-espresso">Estimated Total</span>
                <span className="font-serif text-2xl font-semibold text-espresso">
                  {formatCurrency(subtotal)}
                </span>
              </div>

              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                onClick={() => setCheckoutNotice(true)}
              >
                Proceed to Order Checkout
                <ArrowRight className="h-4 w-4" />
              </Button>

              {checkoutNotice && (
                <div className="flex items-start gap-2 rounded-xl border border-caramel/35 bg-ivory p-3 text-xs text-espresso">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                  <span>
                    Order placement &amp; payment integration will be connected in the upcoming
                    backend phase.
                  </span>
                </div>
              )}
            </Card>
          </div>
        )}
      </Container>
    </div>
  );
}
