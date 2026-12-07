import { ArrowRight, PackageCheck } from 'lucide-react';
import { Badge, Button, Card, Container, SectionHeading } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function OrdersPage() {
  useDocumentTitle('Your Orders');

  return (
    <div className="py-12 sm:py-16">
      <Container size="narrow" className="space-y-8">
        <SectionHeading
          eyebrow="Order History"
          title="Track Your Fresh Bakes"
          description="Live order tracking and bake-slot updates will sync automatically once Supabase authentication is connected."
        />

        <Card surface="linen" className="flex flex-col items-center py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ivory text-caramel shadow-xs">
            <PackageCheck className="h-6 w-6" />
          </div>
          <Badge tone="caramel" className="mt-5">
            Preview State
          </Badge>
          <h2 className="mt-3 font-serif text-2xl font-semibold text-espresso">
            No active orders yet
          </h2>
          <p className="mt-2 max-w-md text-sm text-espresso/75">
            Once checkout is enabled, every box of brownies and blondies you reserve will appear
            here with live oven and dispatch milestones.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button to="/menu" variant="primary">
              Shop Brownies &amp; Blondies
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button to="/boxes" variant="outline">
              Explore Assorted Boxes
            </Button>
          </div>
        </Card>
      </Container>
    </div>
  );
}
