import {
  BarChart3,
  Boxes,
  ChefHat,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@shared/components/common';
import { useAuth } from '@shared/context/AuthContext';
import { cn } from '@shared/lib/cn';

const STOREFRONT_URL =
  import.meta.env.VITE_STOREFRONT_URL?.trim() || 'https://sweet-fix-home-bakes.vercel.app';

const ADMIN_NAV = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Products', to: '/products', icon: Package },
  { label: 'Orders', to: '/orders', icon: ShoppingCart },
  { label: 'Offers & Coupons', to: '/offers', icon: Tag },
  { label: 'Customers', to: '/customers', icon: Users },
  { label: 'Inventory', to: '/inventory', icon: Boxes },
  { label: 'Expenses', to: '/expenses', icon: Receipt },
  { label: 'Reports', to: '/reports', icon: BarChart3 },
  { label: 'Settings', to: '/settings', icon: Settings },
];

interface AdminSidebarProps {
  onCloseMobile?: () => void;
}

export function AdminSidebar({ onCloseMobile }: AdminSidebarProps) {
  const navigate = useNavigate();
  const { signOut, user, profile } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    onCloseMobile?.();
    navigate('/');
  };

  return (
    <aside className="flex h-full flex-col justify-between overflow-y-auto bg-espresso text-ivory">
      <div className="space-y-5 p-5">
        <div className="flex items-center justify-between gap-2 border-b border-ivory/12 pb-4">
          <BrandLogo to="/dashboard" tone="light" subtitle="Admin Portal" />
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close admin navigation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ivory/15 text-ivory lg:hidden cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="rounded-xl border border-ivory/10 bg-ivory/5 px-3.5 py-2.5 text-xs text-linen/80">
          <div className="flex items-center gap-2 font-medium text-ivory">
            <ChefHat className="h-4 w-4 text-caramel" />
            <span className="truncate">{profile?.fullName ?? 'Authorised Admin'}</span>
          </div>
          <p className="mt-1 truncate text-[11px] text-linen/65">
            {profile?.email ?? user?.email ?? 'Firebase Admin Session'}
          </p>
        </div>

        <nav className="space-y-1" aria-label="Admin Portal Navigation">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-caramel text-ink-button shadow-xs'
                      : 'text-linen/80 hover:bg-ivory/10 hover:text-ivory'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-ivory/12 p-5">
        <a
          href={STOREFRONT_URL}
          target="_blank"
          rel="noreferrer"
          onClick={onCloseMobile}
          className="flex items-center justify-between rounded-xl border border-ivory/15 px-3.5 py-2.5 text-xs font-medium text-linen/85 transition hover:border-caramel hover:text-ivory"
        >
          <span>Customer Storefront</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-linen/75 transition hover:bg-ivory/10 hover:text-ivory cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
