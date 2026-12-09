import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button, Divider, Input } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { firebaseConfigStatus, isFirebaseConfigured, isGoogleAuthEnabled } from '@/firebase';
import { validateEmail } from '@/utils/validation';

export function LoginPage() {
  useDocumentTitle('Sign In');
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const {
    user,
    role,
    isAdmin,
    isLoading,
    signInWithPassword,
    signInWithGoogle,
    resendVerificationEmail,
  } = useAuth();

  const fromState = (location.state as { from?: string } | null)?.from;
  const redirectTarget = fromState && fromState.startsWith('/') ? fromState : '/';
  const isVerifiedRedirect = searchParams.get('verified') === '1';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string | null; password?: string | null }>(
    {}
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user && role !== null) {
      if (isAdmin && (!fromState || fromState.startsWith('/admin'))) {
        navigate(fromState && fromState.startsWith('/admin') ? fromState : '/admin', {
          replace: true,
        });
      } else {
        navigate(redirectTarget, { replace: true });
      }
    }
  }, [isLoading, user, role, isAdmin, fromState, navigate, redirectTarget]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setResendSuccess(null);
    setNeedsVerification(false);

    const emailErr = validateEmail(email);
    const passwordErr = password ? null : 'Password is required.';
    setFieldErrors({ email: emailErr, password: passwordErr });

    if (emailErr || passwordErr) return;

    setSubmitting(true);
    try {
      const signedInRole = await signInWithPassword(email.trim(), password);
      if (signedInRole === 'admin' && (!fromState || fromState.startsWith('/admin'))) {
        navigate(fromState && fromState.startsWith('/admin') ? fromState : '/admin', {
          replace: true,
        });
      } else {
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in.';
      if (msg.toLowerCase().includes('email not confirmed')) {
        setNeedsVerification(true);
        setFormError(
          'Your email address is not verified yet. Please click the verification link in your inbox or resend it below.'
        );
      } else {
        setFormError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    const emailErr = validateEmail(email);
    if (emailErr) {
      setFieldErrors((prev) => ({ ...prev, email: emailErr }));
      return;
    }
    try {
      await resendVerificationEmail(email.trim());
      setResendSuccess(`Verification email resent to ${email.trim()}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to resend verification email.');
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle(redirectTarget);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not be initiated. Ensure Google Sign-In is enabled in Firebase Authentication.'
      );
      setGoogleSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account Sign In"
      title="Welcome Back"
      subtitle="Sign in with your email or Google account to continue."
    >
      <div className="space-y-5">
        {fromState && (
          <div className="flex items-start gap-2.5 rounded-xl border border-caramel/35 bg-linen/80 p-3.5 text-xs text-espresso">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
            <p>Please sign in to continue to your requested shopping or ordering page.</p>
          </div>
        )}

        {isVerifiedRedirect && (
          <div className="flex items-start gap-2.5 rounded-xl border border-caramel/40 bg-caramel/12 p-3.5 text-xs text-espresso">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
            <p>Your email address is verified. You can now sign in below.</p>
          </div>
        )}

        {!isFirebaseConfigured && (
          <div className="flex items-start gap-2.5 rounded-xl border border-caramel/40 bg-linen p-3.5 text-xs text-espresso">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
            <p>
              {firebaseConfigStatus.reason ??
                'Configure your VITE_FIREBASE_* keys in .env.local before signing in.'}
            </p>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="space-y-2 rounded-xl border border-espresso/25 bg-linen p-3.5 text-xs text-espresso"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <p>{formError}</p>
            </div>
            {needsVerification && (
              <Button type="button" variant="secondary" size="sm" onClick={() => void handleResend()}>
                <Mail className="h-3.5 w-3.5" />
                Resend Verification Email
              </Button>
            )}
          </div>
        )}

        {resendSuccess && (
          <div className="flex items-start gap-2 rounded-xl border border-caramel/40 bg-caramel/12 p-3.5 text-xs text-espresso">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
            <p>{resendSuccess}</p>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            placeholder="ananya@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
            required
          />

          <div className="space-y-1.5">
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              required
            />
            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-caramel underline decoration-caramel/60 underline-offset-4 hover:text-espresso"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            disabled={!isFirebaseConfigured || submitting}
          >
            {submitting ? 'Signing In...' : 'Sign In'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        {isGoogleAuthEnabled && (
          <>
            <Divider label="Or" />
            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              disabled={googleSubmitting}
              onClick={() => void handleGoogleSignIn()}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.48-1.71 4.34-5.27 4.34-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.16 14.69 3.2 12.18 3.2 7.21 3.2 3.2 7.21 3.2 12.18s4.01 8.98 8.98 8.98c5.18 0 8.62-3.64 8.62-8.77 0-.59-.06-1.04-.15-1.29z"
                />
              </svg>
              {googleSubmitting ? 'Redirecting to Google...' : 'Continue with Google'}
            </Button>
          </>
        )}

        <p className="pt-2 text-center text-xs text-espresso/75">
          New to The Sweet Fix?{' '}
          <Link
            to="/register"
            state={{ from: redirectTarget }}
            className="font-semibold text-espresso underline decoration-caramel underline-offset-4 hover:text-caramel"
          >
            Create an account
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
