import { useMemo, useState } from 'react';
import { ArrowUpDown, Camera, Database, Search, SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ProductCard } from '@/components/common';
import { Badge, Button, Card, Container, ProductCardSkeleton, SectionHeading } from '@shared/components/ui';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { cn } from '@shared/lib/cn';
import type { ProductCategory } from '@shared/types';

const CATEGORY_TABS: Array<{ label: string; value: 'all' | ProductCategory }> = [
  { label: 'All Bakes', value: 'all' },
  { label: 'Brownies', value: 'brownies' },
  { label: 'Blondies', value: 'blondies' },
  { label: 'Assorted Boxes', value: 'assorted-boxes' },
];

type PriceSort = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';
type AvailabilityFilter = 'all' | 'available' | 'unavailable';

export function MenuPage() {
  useDocumentTitle('Product Catalogue');
  const { products, isLoading, error, isConfigured, refreshCatalog } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramCategory = searchParams.get('category');
  const activeCategory: 'all' | ProductCategory =
    paramCategory === 'brownies' ||
    paramCategory === 'blondies' ||
    paramCategory === 'assorted-boxes'
      ? paramCategory
      : 'all';

  const [searchQuery, setSearchQuery] = useState('');
  const [priceSort, setPriceSort] = useState<PriceSort>('featured');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('all');

  const handleSelectCategory = (value: 'all' | ProductCategory) => {
    if (value === 'all') {
      setSearchParams({});
    } else {
      setSearchParams({ category: value });
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setPriceSort('featured');
    setAvailabilityFilter('all');
    setSearchParams({});
  };

  const filteredAndSortedProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = products.filter((product) => {
      if (!product.isActive || product.isArchived) return false;
      const matchesCategory = activeCategory === 'all' || product.category === activeCategory;
      const inStock = product.isAvailable && product.stockQuantity > 0;
      const matchesAvailability =
        availabilityFilter === 'all' ||
        (availabilityFilter === 'available' && inStock) ||
        (availabilityFilter === 'unavailable' && !inStock);

      const matchesSearch =
        query === '' ||
        product.name.toLowerCase().includes(query) ||
        product.id.toLowerCase().includes(query) ||
        product.description.toLowerCase().includes(query);

      return matchesCategory && matchesAvailability && matchesSearch;
    });

    return [...filtered].sort((a, b) => {
      switch (priceSort) {
        case 'price-asc':
          return a.offerPrice - b.offerPrice;
        case 'price-desc':
          return b.offerPrice - a.offerPrice;
        case 'name-asc':
          return a.name.localeCompare(b.name);
        case 'featured':
        default:
          return Number(b.isFeatured) - Number(a.isFeatured);
      }
    });
  }, [products, activeCategory, availabilityFilter, searchQuery, priceSort]);

  const hasActiveFilters =
    activeCategory !== 'all' ||
    searchQuery.trim() !== '' ||
    priceSort !== 'featured' ||
    availabilityFilter !== 'all';

  return (
    <div className="py-12 sm:py-16">
      <Container size="wide" className="space-y-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-5 border-b border-espresso/12 pb-7 lg:flex-row lg:items-end">
          <SectionHeading
            eyebrow="Opening-Offer Menu"
            title="Artisan Brownies, Blondies &amp; Assorted Boxes"
            description="Explore all 11 opening-offer bakes. Filter by category, availability, or price—and click any square for full product details."
          />

          <Badge tone="linen" className="self-start lg:self-auto">
            <Camera className="h-3.5 w-3.5 text-caramel" />
            Temporary photography shown until original kitchen photos arrive
          </Badge>
        </div>

        {/* Search, Category, Sort & Availability Controls */}
        <Card surface="linen" className="space-y-5 p-5 sm:p-6">
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Search Box */}
            <div className="relative lg:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-espresso/55" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search brownies, blondies, or product ID..."
                aria-label="Search products"
                className="w-full rounded-xl border border-espresso/20 bg-ivory py-2.5 pr-9 pl-10 text-sm text-espresso placeholder:text-espresso/45 focus:border-caramel focus:outline-none focus:ring-2 focus:ring-caramel/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-espresso/60 hover:text-espresso cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Price Sorting */}
            <div className="relative lg:col-span-4">
              <ArrowUpDown className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-espresso/55" />
              <select
                value={priceSort}
                onChange={(e) => setPriceSort(e.target.value as PriceSort)}
                aria-label="Sort products by price"
                className="w-full appearance-none rounded-xl border border-espresso/20 bg-ivory py-2.5 pr-8 pl-10 text-sm text-espresso focus:border-caramel focus:outline-none focus:ring-2 focus:ring-caramel/20 cursor-pointer"
              >
                <option value="featured">Sort: Featured Bestsellers</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>

            {/* Availability Filtering */}
            <div className="relative lg:col-span-3">
              <SlidersHorizontal className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-espresso/55" />
              <select
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value as AvailabilityFilter)}
                aria-label="Filter by availability"
                className="w-full appearance-none rounded-xl border border-espresso/20 bg-ivory py-2.5 pr-8 pl-10 text-sm text-espresso focus:border-caramel focus:outline-none focus:ring-2 focus:ring-caramel/20 cursor-pointer"
              >
                <option value="all">Availability: All</option>
                <option value="available">In Stock Only</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </div>
          </div>

          {/* Category Tabs & Result Counter */}
          <div className="flex flex-col justify-between gap-4 border-t border-espresso/10 pt-4 sm:flex-row sm:items-center">
            <div
              role="tablist"
              aria-label="Filter menu by category"
              className="flex flex-wrap gap-2"
            >
              {CATEGORY_TABS.map((tab) => {
                const isSelected = activeCategory === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectCategory(tab.value)}
                    className={cn(
                      'rounded-full px-4 py-2 text-xs font-medium tracking-wide transition cursor-pointer sm:text-sm',
                      isSelected
                        ? 'bg-caramel text-ink-button shadow-xs'
                        : 'border border-espresso/15 bg-ivory text-ink-button hover:bg-ivory/80'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs text-espresso/75">
              <span>
                Showing <strong className="text-espresso">{filteredAndSortedProducts.length}</strong>{' '}
                of {products.filter((p) => p.isActive && !p.isArchived).length} bakes
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="font-medium text-caramel underline underline-offset-4 hover:text-espresso cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        </Card>

        {/* Product Grid, Loading Skeletons, or Firebase Status */}
        {isLoading ? (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <ProductCardSkeleton key={idx} />
            ))}
          </div>
        ) : error ? (
          <Card surface="linen" className="flex flex-col items-center py-12 text-center space-y-3">
            <Database className="h-8 w-8 text-caramel" />
            <h2 className="font-serif text-2xl font-semibold text-espresso">
              {isConfigured ? 'Unable to load products' : 'Connect Firebase Database'}
            </h2>
            <p className="max-w-lg text-sm text-espresso/75">{error}</p>
            {isConfigured && (
              <Button type="button" variant="primary" size="sm" onClick={() => void refreshCatalog()}>
                Retry Query
              </Button>
            )}
          </Card>
        ) : filteredAndSortedProducts.length === 0 ? (
          <Card surface="ivory" className="flex flex-col items-center py-14 text-center">
            <h2 className="font-serif text-2xl font-semibold text-espresso">
              No bakes match your current filters
            </h2>
            <p className="mt-2 max-w-md text-sm text-espresso/75">
              Try clearing your search term or switching availability and category filters.
            </p>
            <Button type="button" variant="primary" size="md" className="mt-6" onClick={resetAllFilters}>
              Show All {products.filter((p) => p.isActive && !p.isArchived).length} Bakes
            </Button>
          </Card>
        ) : (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {filteredAndSortedProducts.map((product, idx) => (
              <ProductCard key={product.id} product={product} index={idx} />
            ))}
          </div>
        )}
      </Container>
    </div>
  );
}
