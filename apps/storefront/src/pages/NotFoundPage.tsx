import { ArrowLeft } from 'lucide-react';
import { Button, Container } from '@shared/components/ui';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-ivory px-5 py-20 text-center">
      <Container size="narrow" className="space-y-5">
        <p className="text-xs font-semibold tracking-[0.25em] text-caramel uppercase">404</p>
        <h1 className="font-serif text-4xl font-semibold text-espresso sm:text-5xl">
          This crumb trail led nowhere
        </h1>
        <p className="mx-auto max-w-md text-sm text-espresso/75">
          The page you are looking for does not exist or has moved inside our bakehouse.
        </p>
        <div className="pt-2">
          <Button to="/" variant="primary">
            <ArrowLeft className="h-4 w-4" />
            Return to Storefront
          </Button>
        </div>
      </Container>
    </div>
  );
}
