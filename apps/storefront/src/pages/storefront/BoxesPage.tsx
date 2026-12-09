import { Check, Gift } from 'lucide-react';
import { ProductCard } from '@/components/common';
import { Badge, Button, Card, Container, ProductCardSkeleton, SectionHeading } from '@shared/components/ui';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';

const BOX_FORMATS = [
  {
    title: 'The Classic Quartet (4)',
    subtitle: 'Ideal for cozy evenings',
    perks: ['Choose any 1 signature flavour', 'Parchment-lined keepsake sleeve', 'Eggless available'],
  },
  {
    title: 'The Tasting Six (6)',
    subtitle: 'Our bestseller for gifting',
    perks: ['3 brownies + 3 blondies', 'Satin caramel ribbon wrap', 'Complimentary message card'],
  },
  {
    title: 'The Celebration Dozen (12)',
    subtitle: 'Built for dinner parties & teams',
    perks: ['6 rotating house flavours', 'Wax-stamped tasting guide', 'Priority morning bake slot'],
  },
];

export function BoxesPage() {
  useDocumentTitle('Assorted Brownie Boxes');
  const { products, isLoading, error } = useCatalog();
  const boxProducts = products.filter(
    (p) => p.isActive && !p.isArchived && p.category === 'assorted-boxes'
  );

  return (
    <div className="py-12 sm:py-16">
      <Container size="wide" className="space-y-14">
        <div className="rounded-3xl border border-espresso/10 bg-linen/80 p-8 sm:p-12">
          <div className="max-w-2xl space-y-4">
            <Badge tone="caramel">
              <Gift className="h-3.5 w-3.5" />
              Curated Gift Assortments
            </Badge>
            <h1 className="font-serif text-3xl font-semibold text-espresso sm:text-5xl">
              Assorted Brownie &amp; Blondie Boxes
            </h1>
            <p className="text-sm leading-relaxed text-espresso/80 sm:text-base">
              Whether you crave dark Belgian cocoa, toasted walnut crunch, or golden brown-butter
              blondies, our curated boxes bring every texture together in one ribbon-tied keepsake.
            </p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {BOX_FORMATS.map((box) => (
            <Card key={box.title} surface="ivory" className="flex flex-col justify-between space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-semibold tracking-wider text-caramel uppercase">
                  {box.subtitle}
                </p>
                <h2 className="font-serif text-2xl font-semibold text-espresso">{box.title}</h2>
                <ul className="space-y-2 pt-2">
                  {box.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2 text-sm text-espresso/80">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button to="/contact" variant="secondary" size="sm" fullWidth>
                Request Custom Box
              </Button>
            </Card>
          ))}
        </div>

        <div className="space-y-8">
          <SectionHeading
            eyebrow="Ready To Reserve"
            title="Curated Box Editions"
            description="Pre-configured assortments ready for upcoming checkout integration."
          />
          <div className="grid gap-7 md:grid-cols-2">
            {isLoading ? (
              Array.from({ length: 2 }).map((_, idx) => <ProductCardSkeleton key={idx} />)
            ) : error ? (
              <Card surface="linen" className="md:col-span-2 p-6 text-sm text-espresso/80">
                {error}
              </Card>
            ) : (
              boxProducts.map((product, idx) => (
                <ProductCard key={product.dbId} product={product} index={idx} />
              ))
            )}
          </div>
        </div>
      </Container>
    </div>
  );
}
