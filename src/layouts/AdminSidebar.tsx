import {
  ChefHat,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common';
import { cn } from '@/lib/cn';

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Bakes & Boxes', to: '/admin/products', icon: Package },
  { label: 'Orders Queue', to: '/admin/orders', icon: ShoppingCart },
  { label: 'Customers & Inquiries', to: '/admin/customers', icon: Users },
  { label: 'Kitchen Settings', to: '/admin/settings', icon: Settings },
];

interface AdminSidebarProps {
  onCloseMobile?: () => void;
}

export function AdminSidebar({ onCloseMobile }: AdminSidebarProps) {
  const navigate = useNavigate();

  const handleSignOut = () => {
    sessionStorage.removeItem('tsf_admin_session');
    onCloseMobile?.();
    navigate('/admin/login');
  };

  return (
    <aside className="flex h-full flex-col justify-between bg-espresso text-ivory">
      <div className="space-y-6 p-5">
        <div className="flex items-center justify-between gap-2 border-b border-ivory/12 pb-5">
          <BrandLogo to="/admin" tone="light" subtitle="Admin Portal" />
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close admin navigation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-ivory/15 text-ivory lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="rounded-xl border border-ivory/10 bg-ivory/5 px-3.5 py-2.5 text-xs text-linen/80">
          <div className="flex items-center gap-2 font-medium text-ivory">
            <ChefHat className="h-4 w-4 text-caramel" />
            <span>Home Studio Workspace</span>
          </div>
          <p className="mt-1 text-[11px] text-linen/65">
            Local preview mode · Supabase auth ready
          </p>
        </div>

        <nav className="space-y-1" aria-label="Admin Portal Navigation">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-caramel text-ink-button'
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
        <NavLink
          to="/"
          onClick={onCloseMobile}
          className="flex items-center justify-between rounded-xl border border-ivory/15 px-3.5 py-2.5 text-xs font-medium text-linen/85 transition hover:border-caramel hover:text-ivory"
        >
          <span>Customer Storefront</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </NavLink>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-linen/75 transition hover:bg-ivory/10 hover:text-ivory cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Lock Admin Session</span>
        </button>
      </div>
    </aside>
  );
}
