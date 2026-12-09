import { Home, PackageCheck, ShoppingBag, Store, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useCart } from '@/context/CartContext';
import { cn } from '@/utils/cn';

const MOBILE_TABS = [
  { label: 'Home', to: '/', icon: Home, end: true },
  { label: 'Shop', to: '/products', icon: Store },
  { label: 'Cart', to: '/cart', icon: ShoppingBag },
  { label: 'Orders', to: '/orders', icon: PackageCheck },
  { label: 'Profile', to: '/profile', icon: User },
];

export function MobileBottomNav() {
  const { totalItems } = useCart();

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-espresso/15 bg-ivory/96 backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const showBadge = tab.to === '/cart' && totalItems > 0;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors',
                  isActive
                    ? 'bg-linen text-espresso'
                    : 'text-espresso/65 hover:text-espresso'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative">
                    <Icon
                      className={cn(
                        'h-5 w-5 transition-colors',
                        isActive ? 'text-caramel' : 'text-espresso/70'
                      )}
                    />
                    {showBadge && (
                      <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-caramel px-1 text-[10px] font-semibold text-ink-button">
                        {totalItems}
                      </span>
                    )}
                  </span>
                  <span>{tab.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
