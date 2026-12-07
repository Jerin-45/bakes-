import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { Button, Card, Container, Input, SectionHeading, Textarea } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function ContactPage() {
  useDocumentTitle('Custom Orders & Contact');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="py-12 sm:py-16">
      <Container size="default" className="space-y-12">
        <SectionHeading
          eyebrow="Get In Touch"
          title="Custom Assorted Boxes &amp; Gifting Inquiries"
          description="Planning a celebration, corporate hamper, or custom flavour assortment? Leave us a note and we will prepare a bake schedule."
        />

        <div className="grid gap-8 lg:grid-cols-12">
          <Card surface="linen" className="space-y-6 lg:col-span-5">
            <h2 className="font-serif text-2xl font-semibold text-espresso">Home Bakery Studio</h2>
            <div className="space-y-4 text-sm text-espresso/80">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <div>
                  <p className="font-medium text-espresso">Pickup &amp; Local Dispatch</p>
                  <p>By pre-order only · Tuesday to Sunday</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <div>
                  <p className="font-medium text-espresso">Email</p>
                  <p>hello@thesweetfix.bake</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <div>
                  <p className="font-medium text-espresso">Studio Hours</p>
                  <p>9:30 AM – 7:30 PM IST</p>
                </div>
              </div>
            </div>
          </Card>

          <Card surface="ivory" className="lg:col-span-7">
            {submitted ? (
              <div className="flex flex-col items-start gap-4 py-8">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-caramel/15 text-caramel">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="font-serif text-2xl font-semibold text-espresso">
                  Inquiry Preview Recorded
                </h3>
                <p className="text-sm text-espresso/75">
                  This foundation build previews the inquiry experience. Backend submission via
                  Supabase will be wired in the next integration phase.
                </p>
                <Button type="button" variant="secondary" onClick={() => setSubmitted(false)}>
                  Send Another Note
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Your Name" placeholder="Ananya Rao" required />
                  <Input label="Email Address" type="email" placeholder="ananya@example.com" required />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Occasion / Event" placeholder="Birthday, Wedding Favour, Corporate" />
                  <Input label="Estimated Box Count" type="number" min={1} defaultValue={10} />
                </div>
                <Textarea
                  label="Flavour Preferences &amp; Dietary Notes"
                  rows={4}
                  placeholder="Share preferred brownies, blondies, eggless requests, or delivery dates..."
                />
                <Button type="submit" variant="primary" size="md">
                  Submit Gifting Inquiry
                </Button>
              </form>
            )}
          </Card>
        </div>
      </Container>
    </div>
  );
}
