import { Database } from 'lucide-react';
import { Badge, Card, Input } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { isSupabaseConfigured } from '@/lib/supabase';

export function AdminSettingsPage() {
  useDocumentTitle('Admin · Kitchen Settings');

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
          Studio Configuration
        </p>
        <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">Kitchen Settings</h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card surface="ivory" className="space-y-4">
          <h3 className="font-serif text-xl font-semibold text-espresso">Bakery Identity</h3>
          <Input label="Brand Name" defaultValue="The Sweet Fix – Home Bakes" readOnly />
          <Input label="Operating Schedule" defaultValue="Tue – Sun · 9:30 AM – 7:30 PM" readOnly />
          <Input label="Contact Email" defaultValue="hello@thesweetfix.bake" readOnly />
        </Card>

        <Card surface="linen" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-espresso">
              Supabase Backend Bridge
            </h3>
            <Badge tone={isSupabaseConfigured ? 'caramel' : 'ivory'}>
              <Database className="h-3.5 w-3.5" />
              {isSupabaseConfigured ? 'Configured' : 'Awaiting Env Keys'}
            </Badge>
          </div>
          <p className="text-sm leading-relaxed text-espresso/80">
            The Supabase client is initialized in <code className="font-mono text-xs">src/lib/supabase.ts</code>.
            Add <code className="font-mono text-xs">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono text-xs">VITE_SUPABASE_ANON_KEY</code> to a{' '}
            <code className="font-mono text-xs">.env</code> file when ready to connect live database
            tables and admin authentication.
          </p>
        </Card>
      </div>
    </div>
  );
}
