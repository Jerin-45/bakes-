import { HeartHandshake, Sparkles, UtensilsCrossed } from 'lucide-react';
import { Button, Card, Container, SectionHeading } from '@shared/components/ui';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';

const VALUES = [
  {
    icon: UtensilsCrossed,
    title: 'Single-Kitchen Precision',
    body: 'Every tray is weighed in grams, browned slowly on the stove, and pulled from the oven at the exact wobble point for a fudgy centre.',
  },
  {
    icon: Sparkles,
    title: 'Honest Pantry Ingredients',
    body: 'Real cultured butter, 70% dark chocolate couverture, unrefined muscovado sugar, and roasted whole nuts—never compound chocolate or premixes.',
  },
  {
    icon: HeartHandshake,
    title: 'Made For Unhurried Moments',
    body: 'Whether paired with an afternoon pour-over or gifted in a satin-tied dozen, our bakes are designed to turn ordinary days into rituals.',
  },
];

export function AboutPage() {
  useDocumentTitle('Our Story');

  return (
    <div className="py-12 sm:py-16">
      <Container size="default" className="space-y-14">
        <div className="space-y-5">
          <SectionHeading
            eyebrow="Our Story"
            title="Born from late-night chocolate experiments in a warm home kitchen."
            description="The Sweet Fix – Home Bakes began with a single mission: craft brownies and blondies with the depth of a patisserie and the soul of home baking."
          />
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {VALUES.map((val) => {
            const Icon = val.icon;
            return (
              <Card key={val.title} surface="linen" className="space-y-3">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-ivory text-caramel">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="font-serif text-xl font-semibold text-espresso">{val.title}</h2>
                <p className="text-sm leading-relaxed text-espresso/75">{val.body}</p>
              </Card>
            );
          })}
        </div>

        <Card surface="espresso" className="flex flex-col justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-10">
          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-semibold text-ivory">
              Ready to taste a fresh batch?
            </h2>
            <p className="text-sm text-linen/80">
              Explore our signature fudge brownies, golden blondies, and assorted gift boxes.
            </p>
          </div>
          <Button to="/menu" variant="primary" size="md" className="shrink-0">
            Browse the Menu
          </Button>
        </Card>
      </Container>
    </div>
  );
}
