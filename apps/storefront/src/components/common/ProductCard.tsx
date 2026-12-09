import { useState } from 'react';
import { ArrowUpRight, Check, ShoppingBag, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { ImageWithSkeleton } from '@shared/components/common/ImageWithSkeleton';
import { Badge, Button, Card } from '@shared/components/ui';
import { useCart } from '@/context/CartContext';
import {
  calculateDiscountPercentage,
  formatCategoryLabel,
  formatCurrency,
} from '@shared/lib/formatters';
import type { Product } from '@shared/types';

interface ProductCardProps {
  product: Product;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const discountPct = calculateDiscountPercentage(product.originalPrice, product.offerPrice);
  const inStock = product.isAvailable && product.stockQuantity > 0;

  const handleQuickAdd = () => {
    if (!inStock) return;
    void addItem(product.dbId, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.25) }}
      className="h-full"
    >
      <Card
        padded={false}
        className="group flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-elevated)]"
      >
        {/* Product Photography Frame */}
        <Link to={`/product/${product.slug}`} className="relative block aspect-[4/3] overflow-hidden">
          <ImageWithSkeleton
            src={product.images[0] ?? '/images/hero-brownies.jpg'}
            alt={product.name}
            wrapperClassName="h-full w-full"
            className="transition-transform duration-500 group-hover:scale-105"
          />

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/60 via-espresso/10 to-transparent" />

          <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
            <span className="rounded-full bg-ivory/95 px-3 py-1 text-[10px] font-semibold tracking-[0.14em] text-espresso uppercase shadow-xs">
              {formatCategoryLabel(product.category)}
            </span>
            {discountPct !== null ? (
              <span className="rounded-full bg-caramel px-2.5 py-1 text-[10px] font-semibold text-ink-button shadow-xs">
                {discountPct}% OFF
              </span>
            ) : (
              product.isFeatured && (
                <span className="inline-flex items-center gap-1 rounded-full bg-espresso/90 px-2.5 py-1 text-[10px] font-medium text-ivory shadow-xs">
                  <Sparkles className="h-3 w-3 text-caramel" />
                  Bestseller
                </span>
              )
            )}
          </div>

          <div className="absolute right-3.5 bottom-3 left-3.5 flex items-center justify-between gap-2">
            <span className="rounded-md bg-ivory/92 px-2 py-0.5 font-mono text-[10px] font-medium text-espresso">
              {product.id}
            </span>
            <span
              className={
                inStock
                  ? 'rounded-md bg-ivory/92 px-2 py-0.5 text-[10px] font-medium text-espresso'
                  : 'rounded-md bg-espresso/90 px-2 py-0.5 text-[10px] font-medium text-linen'
              }
            >
              {inStock ? `In Stock (${product.stockQuantity})` : 'Unavailable'}
            </span>
          </div>
        </Link>

        {/* Details */}
        <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <Link
                to={`/product/${product.slug}`}
                className="transition-colors group-hover:text-caramel"
              >
                <h3 className="font-serif text-xl font-semibold leading-snug text-espresso">
                  {product.name}
                </h3>
              </Link>
              <div className="shrink-0 text-right">
                <span className="font-serif text-xl font-semibold text-espresso">
                  {formatCurrency(product.offerPrice)}
                </span>
                {product.originalPrice !== null && product.originalPrice > product.offerPrice && (
                  <p className="text-xs text-espresso/55 line-through">
                    {formatCurrency(product.originalPrice)}
                  </p>
                )}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-espresso/75 line-clamp-2">
              {product.description}
            </p>

            {(product.weight || product.portionSize) && (
              <p className="text-xs font-medium text-caramel">
                {[product.weight, product.portionSize].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>

          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {product.tags.map((tag) => (
                <Badge key={tag} tone="linen">
                  {tag}
                </Badge>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={!inStock}
                onClick={handleQuickAdd}
              >
                {justAdded ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Added
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Add to Cart
                  </>
                )}
              </Button>
              <Button to={`/product/${product.slug}`} variant="primary" size="sm">
                Details
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </motion.article>
  );
}
