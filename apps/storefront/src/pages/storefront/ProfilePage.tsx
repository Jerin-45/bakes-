import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  LogOut,
  MailCheck,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, Container, Divider, Input, SectionHeading } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { validateFullName, validateMobileNumber } from '@shared/lib/validation';

export function ProfilePage() {
  useDocumentTitle('Your Profile');
  const navigate = useNavigate();
  const { user, profile, role, isEmailVerified, updateProfile, signOut } = useAuth();

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [errors, setErrors] = useState<{ fullName?: string | null; phone?: string | null }>({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    setFullName(profile?.fullName ?? '');
    setPhone(profile?.phone ?? '');
  }, [profile]);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);

    const nameErr = validateFullName(fullName);
    const phoneErr = phone.trim() ? validateMobileNumber(phone) : null;
    setErrors({ fullName: nameErr, phone: phoneErr });

    if (nameErr || phoneErr) return;

    setSaving(true);
    try {
      await updateProfile({ fullName, phone });
      setFeedback({ type: 'success', text: 'Your profile details have been updated.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  return (
    <div className="py-12 sm:py-16">
      <Container size="narrow" className="space-y-8">
        <SectionHeading
          eyebrow="Customer Account"
          title="Your Sweet Fix Profile"
          description="Manage your contact details, check account verification, and jump to your orders or cart."
        />

        <Card surface="ivory" className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linen text-caramel">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif text-xl font-semibold text-espresso">
                  {profile?.fullName || user?.email}
                </h2>
                <p className="text-xs text-espresso/70">{user?.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge tone={isEmailVerified ? 'caramel' : 'linen'}>
                <MailCheck className="h-3.5 w-3.5" />
                {isEmailVerified ? 'Email Verified' : 'Verification Pending'}
              </Badge>
              <Badge tone="linen">
                <ShieldCheck className="h-3.5 w-3.5 text-caramel" />
                {role ?? 'customer'}
              </Badge>
            </div>
          </div>

          <Divider />

          {feedback && (
            <div className="flex items-start gap-2 rounded-xl border border-caramel/35 bg-linen p-3.5 text-xs text-espresso">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSave(e)} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                error={errors.fullName}
                required
              />
              <Input
                label="Mobile Number"
                type="tel"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={errors.phone}
              />
            </div>

            <Input
              label="Email Address"
              type="email"
              value={user?.email ?? ''}
              readOnly
              hint="Managed through Firebase Authentication."
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button type="submit" variant="primary" size="md" disabled={saving}>
                {saving ? 'Saving Profile...' : 'Save Changes'}
              </Button>

              <Button type="button" variant="outline" size="md" onClick={() => void handleSignOut()}>
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            </div>
          </form>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card surface="linen" className="flex items-center justify-between gap-4 p-5">
            <div>
              <p className="font-serif text-lg font-semibold text-espresso">Your Orders</p>
              <p className="text-xs text-espresso/75">Track upcoming bakes &amp; dispatch</p>
            </div>
            <Button to="/orders" variant="secondary" size="sm">
              <PackageCheck className="h-4 w-4" />
              Orders
            </Button>
          </Card>

          <Card surface="linen" className="flex items-center justify-between gap-4 p-5">
            <div>
              <p className="font-serif text-lg font-semibold text-espresso">Your Cart</p>
              <p className="text-xs text-espresso/75">Review reserved brownies &amp; boxes</p>
            </div>
            <Button to="/cart" variant="secondary" size="sm">
              <ShoppingBag className="h-4 w-4" />
              Cart
            </Button>
          </Card>
        </div>
      </Container>
    </div>
  );
}
