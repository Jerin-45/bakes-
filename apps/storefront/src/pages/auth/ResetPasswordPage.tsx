import { useEffect, useState, type FormEvent } from 'react';
import { verifyPasswordResetCode } from 'firebase/auth';
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button, Input, Skeleton } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { auth } from '@shared/lib/firebase';
import { validateConfirmPassword, validatePassword } from '@shared/lib/validation';

export function ResetPasswordPage() {
  useDocumentTitle('Choose New Password');
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get('oobCode');
  const { user, isLoading, updatePassword } = useAuth();

  const [verifyingCode, setVerifyingCode] = useState(Boolean(oobCode));
  const [codeValid, setCodeValid] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    password?: string | null;
    confirmPassword?: string | null;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!oobCode || !auth) {
      setVerifyingCode(false);
      return;
    }

    let active = true;
    setVerifyingCode(true);
    verifyPasswordResetCode(auth, oobCode)
      .then(() => {
        if (active) setCodeValid(true);
      })
      .catch(() => {
        if (active) setCodeValid(false);
      })
      .finally(() => {
        if (active) setVerifyingCode(false);
      });

    return () => {
      active = false;
    };
  }, [oobCode]);

  const canReset = Boolean(user) || (Boolean(oobCode) && codeValid);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const passwordErr = validatePassword(password);
    const confirmErr = validateConfirmPassword(password, confirmPassword);
    setFieldErrors({ password: passwordErr, confirmPassword: confirmErr });

    if (passwordErr || confirmErr) return;

    setSubmitting(true);
    try {
      await updatePassword(password, oobCode);
      setCompleted(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account Security"
      title="Set New Password"
      subtitle="Enter a new password for your Sweet Fix – Home Bakes account."
    >
      {isLoading || verifyingCode ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
      ) : completed ? (
        <div className="space-y-5 rounded-2xl border border-caramel/35 bg-linen/70 p-6">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-caramel/20 text-caramel">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-semibold text-espresso">Password Updated</h2>
            <p className="text-sm text-espresso/80">
              Your password has been changed successfully. You can continue shopping right away.
            </p>
          </div>
          <Button to={user ? '/' : '/login'} variant="primary" size="md">
            {user ? 'Go to Homepage' : 'Sign In'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      ) : !canReset ? (
        <div className="space-y-5 rounded-2xl border border-espresso/15 bg-linen/70 p-6">
          <div className="flex items-start gap-2.5 text-sm text-espresso">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-caramel" />
            <p>
              This password recovery link is invalid or has expired. Please request a fresh reset
              link to continue.
            </p>
          </div>
          <Button to="/forgot-password" variant="primary" size="md">
            Request New Reset Link
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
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
              label="New Password"
              type="password"
              autoComplete="new-password"
              placeholder="Min 8 chars, letter & number"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              required
            />
            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={fieldErrors.confirmPassword}
              required
            />

            <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Updating Password...' : 'Update Password'}
            </Button>
          </form>
        </div>
      )}
    </AuthShell>
  );
}
