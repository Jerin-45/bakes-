import { Instagram, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '@/components/common';
import { Container } from '@/components/ui';

export function StorefrontFooter() {
  return (
    <footer className="border-t border-espresso/15 bg-espresso pb-20 text-ivory lg:pb-0">
      <Container size="wide" className="py-14 sm:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Summary */}
          <div className="space-y-4">
            <BrandLogo to="/" tone="light" />
            <p className="text-sm leading-relaxed text-linen/80">
              Handcrafted in small batches using Belgian dark couverture, browned butter, and warm
              home-kitchen care.
            </p>
            <div className="flex items-center gap-3 pt-1 text-linen/80">
              <a
                href="https://www.instagram.com/the_sweet_fix_20/"
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram @the_sweet_fix_20"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ivory/15 transition hover:border-caramel hover:text-caramel"
              >
                <Instagram className="h-4 w-4" />
              </a>
              <a
                href="mailto:hello@thesweetfix.bake"
                aria-label="Email The Sweet Fix"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ivory/15 transition hover:border-caramel hover:text-caramel"
              >
                <Mail className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Shop Links */}
          <div className="space-y-3">
            <h3 className="font-serif text-base font-semibold text-ivory">Bakehouse Menu</h3>
            <ul className="space-y-2 text-sm text-linen/80">
              <li>
                <Link to="/menu" className="transition hover:text-caramel">
                  All Small-Batch Bakes
                </Link>
              </li>
              <li>
                <Link to="/menu?category=brownies" className="transition hover:text-caramel">
                  Belgian Fudge Brownies
                </Link>
              </li>
              <li>
                <Link to="/menu?category=blondies" className="transition hover:text-caramel">
                  Brown-Butter Blondies
                </Link>
              </li>
              <li>
                <Link to="/boxes" className="transition hover:text-caramel">
                  Assorted Brownie Boxes
                </Link>
              </li>
            </ul>
          </div>

          {/* Story & Gifting */}
          <div className="space-y-3">
            <h3 className="font-serif text-base font-semibold text-ivory">Customer Care</h3>
            <ul className="space-y-2 text-sm text-linen/80">
              <li>
                <Link to="/about" className="transition hover:text-caramel">
                  About Our Home Bakery
                </Link>
              </li>
              <li>
                <Link to="/orders" className="transition hover:text-caramel">
                  Track Your Orders
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition hover:text-caramel">
                  Bulk &amp; Custom Cake Enquiry
                </Link>
              </li>
              <li>
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 text-caramel transition hover:text-linen"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin Dashboard Portal
                </Link>
              </li>
            </ul>
          </div>

          {/* Baking Schedule */}
          <div className="space-y-3">
            <h3 className="font-serif text-base font-semibold text-ivory">Baking Hours</h3>
            <div className="space-y-2 text-sm text-linen/80">
              <p className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <span>Baked fresh to order from our boutique home studio.</span>
              </p>
              <p>Tuesday – Sunday: 9:30 AM – 7:30 PM</p>
              <p className="text-xs text-linen/65">
                Follow daily bakes on{' '}
                <a
                  href="https://www.instagram.com/the_sweet_fix_20/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-caramel underline underline-offset-4 hover:text-linen"
                >
                  @the_sweet_fix_20
                </a>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-ivory/15 pt-6 text-xs text-linen/65 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} The Sweet Fix – Home Bakes. All rights reserved.</p>
          <p>Handcrafted Brownies, Blondies &amp; Assorted Boxes</p>
        </div>
      </Container>
    </footer>
  );
}
