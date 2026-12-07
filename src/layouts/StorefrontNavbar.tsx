import { useState } from 'react';
import { Lock, ShoppingBag, Sparkles, User, X } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogo } from '@/components/common';
import { Button, Container } from '@/components/ui';
import { useCart } from '@/context/CartContext';
import { cn } from '@/lib/cn';

const DESKTOP_NAV_LINKS = [
  { label: 'Home', to: '/', end: true },
  { label: 'Shop', to: '/menu' },
  { label: 'Assorted Boxes', to: '/boxes' },
  { label: 'About', to: '/about' },
  { label: 'Orders', to: '/orders' },
  { label: 'Contact', to: '/contact' },
];

export function StorefrontNavbar() {
  const [showAnnouncement, setShowAnnouncement] = useState(true);
  const { totalItems } = useCart();

  return (
    <header className="sticky top-0 z-40 border-b border-espresso/10 bg-ivory/95 backdrop-blur-md">
      {/* Opening Offer Announcement Bar */}
      {showAnnouncement && (
        <div className="bg-espresso text-ivory">
          <Container size="wide" className="relative flex items-center justify-center py-2 pr-10">
            <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center text-[11px] font-medium tracking-[0.08em] sm:text-xs">
              <span className="inline-flex items-center gap-1 text-caramel uppercase tracking-[0.14em] font-semibold">
                <Sparkles className="h-3.5 w-3.5" />
                Grand Opening Offer
              </span>
              <span className="text-linen/90">
                15% Off Your First Assorted Brownie Box + Complimentary Wax-Sealed Note
              </span>
              <Link
                to="/boxes"
                className="underline decoration-caramel underline-offset-4 transition hover:text-caramel"
              >
                Claim Offer
              </Link>
            </p>
            <button
              type="button"
              onClick={() => setShowAnnouncement(false)}
              aria-label="Dismiss announcement"
              className="absolute right-3 inline-flex h-6 w-6 items-center justify-center rounded-full text-linen/75 transition hover:bg-ivory/10 hover:text-ivory cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </Container>
        </div>
      )}

      {/* Horizontal Navigation Bar */}
      <Container size="wide">
        <div className="flex h-16 items-center justify-between gap-4 sm:h-18">
          <BrandLogo to="/" />

          {/* Desktop Horizontal Links */}
          <nav aria-label="Primary Storefront Navigation" className="hidden items-center gap-6 lg:flex">
            {DESKTOP_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'relative py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                    isActive
                      ? 'text-espresso after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-caramel'
                      : 'text-espresso/75 hover:text-espresso'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden items-center gap-2.5 lg:flex">
            <Button to="/profile" variant="ghost" size="sm" aria-label="Customer Profile">
              <User className="h-4 w-4" />
              Profile
            </Button>
            <Button to="/admin" variant="outline" size="sm">
              <Lock className="h-3.5 w-3.5" />
              Admin
            </Button>
            <Button to="/cart" variant="primary" size="sm">
              <ShoppingBag className="h-4 w-4" />
              Cart ({totalItems})
            </Button>
          </div>

          {/* Mobile Top Quick Actions (Bottom nav handles primary tabs) */}
          <div className="flex items-center gap-2 lg:hidden">
            <Button to="/boxes" variant="secondary" size="sm">
              Boxes
            </Button>
            <Button to="/admin" variant="ghost" size="sm" aria-label="Admin Portal">
              <Lock className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Container>
    </header>
  );
}
