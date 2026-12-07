import { Menu, ShieldCheck } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/supabase';

interface AdminTopbarProps {
  onOpenMobileMenu: () => void;
}

export function AdminTopbar({ onOpenMobileMenu }: AdminTopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-espresso/10 bg-ivory/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open admin navigation"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-espresso/15 bg-linen/70 text-espresso lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-caramel uppercase">
            Management Portal
          </p>
          <h1 className="font-serif text-lg font-semibold text-espresso leading-tight">
            The Sweet Fix Studio
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Badge tone={isSupabaseConfigured ? 'caramel' : 'linen'} className="hidden sm:inline-flex">
          <ShieldCheck className="h-3.5 w-3.5" />
          {isSupabaseConfigured ? 'Supabase Connected' : 'Local Mock Mode'}
        </Badge>
        <Button to="/" variant="secondary" size="sm">
          Storefront
        </Button>
      </div>
    </header>
  );
}
