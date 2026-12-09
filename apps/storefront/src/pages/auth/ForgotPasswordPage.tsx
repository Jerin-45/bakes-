import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button, Input } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { firebaseConfigStatus, isFirebaseConfigured } from '@shared/lib/firebase';
import { validateEmail } from '@shared/lib/validation';

export function ForgotPasswordPage() {
  useDocumentTitle('Forgot Password');
  const { sendPasswordResetEmail } = useAuth();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const err = validateEmail(email);
    setEmailError(err);
    if (err) return;

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(email.trim());
      setSentTo(email.trim());
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Password Recovery"
      title="Reset Your Password"
      subtitle="Enter the email address associated with your Sweet Fix account and we will send a recovery link."
    >
      {sentTo ? (
        <div className="space-y-5 rounded-2xl border border-caramel/35 bg-linen/70 p-6">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-caramel/20 text-caramel">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-semibold text-espresso">Check Your Inbox</h2>
            <p className="text-sm text-espresso/80">
              If an account exists for <strong className="text-espresso">{sentTo}</strong>, a
              password reset link is on its way. Open the link to choose a new password.
            </p>
          </div>
          <Button to="/login" variant="primary" size="md">
            <ArrowLeft className="h-4 w-4" />
            Back to Sign In
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {!isFirebaseConfigured && (
            <div className="flex items-start gap-2.5 rounded-xl border border-caramel/40 bg-linen p-3.5 text-xs text-espresso">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              <p>{firebaseConfigStatus.reason}</p>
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
              label="Registered Email Address"
              type="email"
              autoComplete="email"
              placeholder="ananya@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={emailError}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={!isFirebaseConfigured || submitting}
            >
              <Mail className="h-4 w-4" />
              {submitting ? 'Sending Reset Link...' : 'Send Reset Link'}
            </Button>
          </form>

          <p className="text-center text-xs text-espresso/75">
            Remembered your password?{' '}
            <Link
              to="/login"
              className="font-semibold text-espresso underline decoration-caramel underline-offset-4 hover:text-caramel"
            >
              Return to Sign In
            </Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
