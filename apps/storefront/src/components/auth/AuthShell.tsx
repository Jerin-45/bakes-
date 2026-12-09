import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { ImageWithSkeleton } from '@/components/common';
import { Badge, Card, Container } from '@shared/components/ui';

interface AuthShellProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthShell({ eyebrow, title, subtitle, children }: AuthShellProps) {
  return (
    <section className="py-10 sm:py-16">
      <Container size="default">
        <div className="grid overflow-hidden rounded-3xl border border-espresso/12 bg-ivory shadow-[var(--shadow-elevated)] lg:grid-cols-12">
          {/* Editorial Brand Panel */}
          <div className="relative hidden flex-col justify-between bg-espresso p-9 text-ivory lg:col-span-5 lg:flex">
            <div className="space-y-4">
              <Badge tone="caramel">
                <Sparkles className="h-3.5 w-3.5" />
                The Sweet Fix – Home Bakes
              </Badge>
              <h2 className="font-serif text-3xl font-semibold leading-snug text-ivory">
                Happiness in Every Bite.
              </h2>
              <p className="text-sm leading-relaxed text-linen/80">
                Sign in to browse our small-batch brownies, blondies, and assorted boxes, manage
                your cart, and track fresh kitchen orders.
              </p>
            </div>

            <div className="mt-8 overflow-hidden rounded-2xl border border-ivory/15">
              <ImageWithSkeleton
                src="/images/hero-brownies.jpg"
                alt="Artisan dark chocolate fudge brownies from The Sweet Fix"
                wrapperClassName="aspect-[4/3] w-full"
              />
            </div>
          </div>

          {/* Form Card Panel */}
          <div className="p-6 sm:p-10 lg:col-span-7">
            <Card surface="ivory" padded={false} className="border-0 shadow-none">
              <div className="space-y-2 pb-6">
                <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
                  {eyebrow}
                </p>
                <h1 className="font-serif text-3xl font-semibold text-espresso sm:text-4xl">
                  {title}
                </h1>
                <p className="text-sm text-espresso/75">{subtitle}</p>
              </div>
              {children}
            </Card>
          </div>
        </div>
      </Container>
    </section>
  );
}
