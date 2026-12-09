import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button, Divider, Input } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { firebaseConfigStatus, isFirebaseConfigured, isGoogleAuthEnabled } from '@shared/lib/firebase';
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validateMobileNumber,
  validatePassword,
} from '@shared/lib/validation';

interface RegisterErrors {
  fullName?: string | null;
  email?: string | null;
  mobileNumber?: string | null;
  password?: string | null;
  confirmPassword?: string | null;
}

export function RegisterPage() {
  useDocumentTitle('Create Account');
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isLoading, signUpCustomer, signInWithGoogle, resendVerificationEmail } = useAuth();

  const fromState = (location.state as { from?: string } | null)?.from;
  const redirectTarget = fromState && fromState.startsWith('/') ? fromState : '/';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [fieldErrors, setFieldErrors] = useState<RegisterErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationSentTo, setVerificationSentTo] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  useEffect(() => {
    if (!isLoading && user) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isLoading, user, navigate, redirectTarget]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setResendMessage(null);

    const errors: RegisterErrors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      mobileNumber: validateMobileNumber(mobileNumber),
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(password, confirmPassword),
    };
    setFieldErrors(errors);

    if (Object.values(errors).some(Boolean)) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await signUpCustomer({
        fullName: fullName.trim(),
        email: email.trim(),
        mobileNumber: mobileNumber.trim(),
        password,
      });

      if (result.needsEmailVerification) {
        setVerificationSentTo(email.trim());
      } else {
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!verificationSentTo) return;
    setFormError(null);
    try {
      await resendVerificationEmail(verificationSentTo);
      setResendMessage(`A fresh verification link was sent to ${verificationSentTo}.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not resend verification email.');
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
      eyebrow="Join The Sweet Fix"
      title="Create Customer Account"
      subtitle="Register to order small-batch brownies, blondies, and assorted gift boxes."
    >
      {verificationSentTo ? (
        <div className="space-y-5 rounded-2xl border border-caramel/35 bg-linen/70 p-6">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-caramel/20 text-espresso">
            <Mail className="h-6 w-6 text-caramel" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-semibold text-espresso">
              Verify Your Email Address
            </h2>
            <p className="text-sm leading-relaxed text-espresso/80">
              We have sent a confirmation link to{' '}
              <strong className="text-espresso">{verificationSentTo}</strong>. Please verify your
              email before signing in.
            </p>
          </div>

          {resendMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-caramel/35 bg-ivory p-3 text-xs text-espresso">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <span>{resendMessage}</span>
            </div>
          )}

          {formError && (
            <div className="flex items-start gap-2 rounded-xl border border-espresso/25 bg-ivory p-3 text-xs text-espresso">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Button to="/login" variant="primary" size="md">
              Go to Sign In
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button type="button" variant="secondary" size="md" onClick={() => void handleResend()}>
              Resend Email
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {!isFirebaseConfigured && (
            <div className="flex items-start gap-2.5 rounded-xl border border-caramel/40 bg-linen p-3.5 text-xs text-espresso">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <p>
                {firebaseConfigStatus.reason ??
                  'Configure your VITE_FIREBASE_* keys in .env.local to enable customer registration.'}
              </p>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-espresso/25 bg-linen p-3.5 text-xs text-espresso"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <p>{formError}</p>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <Input
              label="Full Name"
              type="text"
              autoComplete="name"
              placeholder="Ananya Rao"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              error={fieldErrors.fullName}
              required
            />

            <div className="grid gap-4 sm:grid-cols-2">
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
              <Input
                label="Mobile Number"
                type="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                error={fieldErrors.mobileNumber}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Password"
                type="password"
                autoComplete="new-password"
                placeholder="Min 8 chars, letter & number"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={fieldErrors.password}
                required
              />
              <Input
                label="Confirm Password"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={fieldErrors.confirmPassword}
                required
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={!isFirebaseConfigured || submitting}
            >
              {submitting ? 'Creating Account...' : 'Create Account'}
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
                {googleSubmitting ? 'Redirecting to Google...' : 'Sign up with Google'}
              </Button>
            </>
          )}

          <p className="pt-2 text-center text-xs text-espresso/75">
            Already have an account?{' '}
            <Link
              to="/login"
              state={{ from: redirectTarget }}
              className="font-semibold text-espresso underline decoration-caramel underline-offset-4 hover:text-caramel"
            >
              Sign in here
            </Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
