import { useEffect, useState } from 'react';
import { Lock, LogIn, LogOut, ShoppingBag, Sparkles, User, X } from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common';
import { Button, Container } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { cn } from '@/lib/cn';
import { fetchPublicActiveOffers, type PublicOffer } from '@/services/promotionsService';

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
  const [headlineOffer, setHeadlineOffer] = useState<PublicOffer | null>(null);
  const navigate = useNavigate();
  const { user, isAdmin, signOut } = useAuth();
  const { totalItems } = useCart();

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

          {/* Desktop Auth & Cart Actions */}
          <div className="hidden items-center gap-2 lg:flex">
            {user ? (
              <>
                <Button to="/profile" variant="ghost" size="sm" aria-label="Customer Profile">
                  <User className="h-4 w-4" />
                  Profile
                </Button>
                {isAdmin && (
                  <Button to="/admin" variant="outline" size="sm">
                    <Lock className="h-3.5 w-3.5" />
                    Admin
                  </Button>
                )}
                <Button to="/cart" variant="primary" size="sm">
                  <ShoppingBag className="h-4 w-4" />
                  Cart ({totalItems})
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Sign out"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <Button to="/login" variant="ghost" size="sm">
                  <LogIn className="h-4 w-4" />
                  Sign In
                </Button>
                <Button to="/register" variant="primary" size="sm">
                  Register
                </Button>
                <Button to="/admin" variant="outline" size="sm" aria-label="Admin Portal">
                  <Lock className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
          </div>

          {/* Mobile Top Quick Actions (Bottom nav handles Home, Shop, Cart, Orders, Profile) */}
          <div className="flex items-center gap-2 lg:hidden">
            {user ? (
              <Button to="/boxes" variant="secondary" size="sm">
                Boxes
              </Button>
            ) : (
              <Button to="/login" variant="primary" size="sm">
                Sign In
              </Button>
            )}
            <Button to="/admin" variant="ghost" size="sm" aria-label="Admin Portal">
              <Lock className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Container>
    </header>
  );
}
