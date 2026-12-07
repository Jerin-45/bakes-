import { useState, type FormEvent } from 'react';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/common';
import { Badge, Button, Card, Input } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function AdminLoginPage() {
  useDocumentTitle('Admin Sign In');
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('baker@thesweetfix.bake');
  const [passcode, setPasscode] = useState('sweetfix-studio');

  const from = (location.state as { from?: string } | null)?.from ?? '/admin';

  const handleLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sessionStorage.setItem('tsf_admin_session', 'active');
    navigate(from, { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-ivory px-5 py-12 text-espresso">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo to="/" subtitle="Admin Portal" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-espresso/75 hover:text-espresso"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Storefront
          </Link>
        </div>

        <Card surface="ivory" className="space-y-6 p-7 sm:p-8 shadow-[var(--shadow-elevated)]">
          <div className="space-y-2">
            <Badge tone="caramel">
              <Lock className="h-3 w-3" />
              Protected Studio Portal
            </Badge>
            <h1 className="font-serif text-3xl font-semibold text-espresso">Baker Sign In</h1>
            <p className="text-sm text-espresso/75">
              Access The Sweet Fix order queue, bake catalog, and gifting inquiries.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              label="Studio Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Studio Passkey"
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              required
            />

            <Button type="submit" variant="primary" size="lg" fullWidth>
              Enter Admin Dashboard
            </Button>
          </form>

          <div className="flex items-start gap-2.5 rounded-xl border border-espresso/10 bg-linen/75 p-3.5 text-xs text-espresso/80">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
            <p>
              <strong>Foundation Preview:</strong> Uses local session guard for now. Ready to swap
              with Supabase Auth &amp; Row-Level Security policies.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
