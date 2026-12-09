import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@shared/components/common';
import { Badge, Button, Card, Input } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { firebaseConfigStatus, isFirebaseConfigured } from '@shared/lib/firebase';
import { validateEmail } from '@shared/lib/validation';

const STOREFRONT_URL =
  import.meta.env.VITE_STOREFRONT_URL?.trim() || 'https://sweet-fix-home-bakes.vercel.app';

export function AdminLoginPage() {
  useDocumentTitle('Admin Sign In', { noIndex: true });
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin, isLoading, signInAdminWithPassword, signOut } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard';

  useEffect(() => {
    if (!isLoading && user && isAdmin) {
      navigate(from, { replace: true });
    }
  }, [isLoading, user, isAdmin, navigate, from]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setErrorMessage(emailErr);
      return;
    }
    if (!password) {
      setErrorMessage('Password is required.');
      return;
    }

    setSubmitting(true);
    try {
      await signInAdminWithPassword(email.trim(), password);
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-ivory px-5 py-12 text-espresso">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo to="/" subtitle="Admin Portal" />
          <a
            href={STOREFRONT_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-espresso/75 hover:text-espresso"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Storefront
          </a>
        </div>

        <Card surface="linen" className="space-y-6 p-7 sm:p-8 shadow-[var(--shadow-elevated)]">
          <div className="space-y-2">
            <Badge tone="caramel">
              <Lock className="h-3 w-3" />
              Authorised Administrators Only
            </Badge>
            <h1 className="font-serif text-3xl font-semibold text-espresso">Admin Sign In</h1>
            <p className="text-sm text-espresso/75">
              Sign in with an administrator account verified in{' '}
              <code className="font-mono text-xs">admins/&#123;uid&#125;</code>. Public admin
              registration is disabled.
            </p>
          </div>

          {!isLoading && user && !isAdmin && (
            <div className="flex flex-col gap-2 rounded-xl border border-caramel/40 bg-ivory p-3.5 text-xs text-espresso">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <p>
                  You are currently signed in as customer{' '}
                  <strong className="font-medium">{user.email}</strong>, which does not have
                  active administrator privileges.
                </p>
              </div>
              <div>
                <Button type="button" variant="secondary" size="sm" onClick={() => void signOut()}>
                  Sign Out of Customer Session
                </Button>
              </div>
            </div>
          )}

          {!isFirebaseConfigured && (
            <div className="flex items-start gap-2.5 rounded-xl border border-caramel/40 bg-ivory p-3.5 text-xs text-espresso">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <p>
                {firebaseConfigStatus.reason ??
                  'Configure your VITE_FIREBASE_* keys in .env.local before signing in.'}
              </p>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-espresso/25 bg-ivory p-3.5 text-xs text-espresso"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <p>{errorMessage}</p>
            </div>
          )}

          <form onSubmit={(e) => void handleLogin(e)} noValidate className="space-y-4">
            <Input
              label="Administrator Email"
              type="email"
              autoComplete="email"
              placeholder="owner@thesweetfix.bake"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={!isFirebaseConfigured || submitting}
            >
              {submitting ? 'Verifying Admin Role...' : 'Sign In to Admin Portal'}
            </Button>
          </form>

          <div className="flex items-start gap-2.5 rounded-xl border border-espresso/12 bg-ivory p-3.5 text-xs text-espresso/80">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
            <p>
              Authorised administrators are verified by matching UID document in{' '}
              <code className="font-mono">admins/&#123;uid&#125;</code> with{' '}
              <code className="font-mono">role: &quot;admin&quot;</code> and{' '}
              <code className="font-mono">active: true</code>.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
