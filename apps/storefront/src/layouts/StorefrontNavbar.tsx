import { useEffect, useState } from 'react';
import {
  LogIn,
  LogOut,
  Menu,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common';
import { Button, Container } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { cn } from '@shared/lib/cn';
import { fetchPublicActiveOffers, type PublicOffer } from '@shared/services/promotionsService';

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [headlineOffer, setHeadlineOffer] = useState<PublicOffer | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { totalItems } = useCart();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    fetchPublicActiveOffers()
      .then((rows) => {
        if (rows.length > 0) setHeadlineOffer(rows[0]);
      })
      .catch(() => {
        // Ignore transient network errors for announcement strip
      });
  }, []);

  const handleSignOut = async () => {
    await signOut();
    setMobileMenuOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-espresso/10 bg-ivory/95 backdrop-blur-md">
      {/* Opening Offer Announcement Bar */}
      {showAnnouncement && (
        <div className="bg-espresso text-ivory">
          <Container size="wide" className="relative flex items-center justify-center py-2 pr-10">
            <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center text-[11px] font-medium tracking-[0.08em] sm:text-xs">
              <span className="inline-flex items-center gap-1 font-semibold tracking-[0.14em] text-caramel uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                {headlineOffer ? headlineOffer.badgeText : 'Grand Opening Offer'}
              </span>
              <span className="text-linen/90">
                {headlineOffer
                  ? headlineOffer.description
                  : '15% Off Your First Assorted Brownie Box + Complimentary Wax-Sealed Note'}
              </span>
              <Link
                to="/boxes"
                className="underline decoration-caramel underline-offset-4 transition hover:text-caramel"
              >
                {headlineOffer?.code ? `Use ${headlineOffer.code}` : 'Claim Offer'}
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

          {/* Desktop & Laptop Horizontal Links */}
          <nav
            aria-label="Primary Storefront Navigation"
            className="hidden items-center gap-6 xl:gap-7 lg:flex"
          >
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

          {/* Desktop Auth & Cart Actions */}
          <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
            {user ? (
              <>
                <Button to="/profile" variant="ghost" size="sm" aria-label="Customer Profile">
                  <User className="h-4 w-4" />
                  Profile
                </Button>
                <Button to="/cart" variant="primary" size="sm">
                  <ShoppingBag className="h-4 w-4" />
                  Cart ({totalItems})
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label="Log out"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Button to="/cart" variant="ghost" size="sm" aria-label="View Cart">
                  <ShoppingBag className="h-4 w-4" />
                  Cart ({totalItems})
                </Button>
                <Button to="/login" variant="ghost" size="sm">
                  <LogIn className="h-4 w-4" />
                  Sign In
                </Button>
                <Button to="/register" variant="primary" size="sm">
                  Register
                </Button>
              </>
            )}
          </div>

          {/* Mobile & Tablet Top Quick Actions + Hamburger Toggle */}
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <Link
              to="/cart"
              aria-label={`Shopping cart with ${totalItems} items`}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-espresso/15 bg-linen/70 text-espresso transition hover:bg-linen"
            >
              <ShoppingBag className="h-4 w-4" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-caramel px-1 text-[10px] font-semibold text-ink-button">
                  {totalItems}
                </span>
              )}
            </Link>

            {user ? (
              <Button to="/profile" variant="secondary" size="sm" className="hidden sm:inline-flex">
                <User className="h-3.5 w-3.5" />
                Profile
              </Button>
            ) : (
              <Button to="/login" variant="primary" size="sm">
                Sign In
              </Button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-espresso/15 bg-ivory text-espresso transition hover:bg-linen cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </Container>

      {/* Mobile & Tablet Hamburger Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-espresso/10 bg-ivory lg:hidden">
          <Container size="wide" className="space-y-4 py-4">
            <nav aria-label="Mobile Storefront Menu" className="grid gap-1 sm:grid-cols-2">
              {DESKTOP_NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-linen text-espresso'
                        : 'text-espresso/80 hover:bg-linen/60 hover:text-espresso'
                    )
                  }
                >
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-espresso/10 pt-3">
              {user ? (
                <>
                  <Button
                    to="/profile"
                    variant="secondary"
                    size="sm"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <User className="h-4 w-4" />
                    Profile
                  </Button>
                  <Button
                    to="/cart"
                    variant="primary"
                    size="sm"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Cart ({totalItems})
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleSignOut()}
                  >
                    <LogOut className="h-4 w-4" />
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    to="/login"
                    variant="secondary"
                    size="sm"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <LogIn className="h-4 w-4" />
                    Sign In
                  </Button>
                  <Button
                    to="/register"
                    variant="primary"
                    size="sm"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Register
                  </Button>
                </>
              )}
            </div>
          </Container>
        </div>
      )}
    </header>
  );
}
