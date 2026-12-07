import { Heart, ShieldCheck, User } from 'lucide-react';
import { Badge, Button, Card, Container, SectionHeading } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function ProfilePage() {
  useDocumentTitle('Customer Profile');

  return (
    <div className="py-12 sm:py-16">
      <Container size="narrow" className="space-y-8">
        <SectionHeading
          eyebrow="Your Account"
          title="Sweet Fix Member Profile"
          description="Manage delivery preferences, saved gifting addresses, and dietary notes once customer accounts are enabled."
        />

        <div className="grid gap-6 sm:grid-cols-2">
          <Card surface="ivory" className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linen text-caramel">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif text-xl font-semibold text-espresso">Guest Visitor</h2>
                <p className="text-xs text-espresso/70">Supabase Auth ready</p>
              </div>
            </div>
            <p className="text-sm text-espresso/75">
              Sign-in and saved customer profiles will be activated during the Supabase backend
              phase.
            </p>
            <Badge tone="linen">
              <ShieldCheck className="h-3.5 w-3.5 text-caramel" />
              Foundation Preview
            </Badge>
          </Card>

          <Card surface="linen" className="flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-ivory text-caramel">
                <Heart className="h-5 w-5" />
              </div>
              <h3 className="font-serif text-xl font-semibold text-espresso">
                Need a Custom Order?
              </h3>
              <p className="text-sm text-espresso/75">
                Planning an event or bulk brownie box gifting? Send an enquiry directly to our home
                kitchen.
              </p>
            </div>
            <Button to="/contact" variant="primary" size="sm" fullWidth>
              Send Bulk / Custom Enquiry
            </Button>
          </Card>
        </div>
      </Container>
    </div>
  );
}
