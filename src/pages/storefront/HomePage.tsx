import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  CakeSlice,
  CheckCircle2,
  Clock,
  Flame,
  Gift,
  Instagram,
  Mail,
  MapPin,
  Quote,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react';
import { ImageWithSkeleton, ProductCard } from '@/components/common';
import {
  Badge,
  Button,
  Card,
  Container,
  Divider,
  Input,
  ProductCardSkeleton,
  SectionHeading,
  Textarea,
} from '@/components/ui';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

const PRODUCT_CATEGORIES = [
  {
    title: 'Fudge Brownies',
    eyebrow: '70% Dark Couverture',
    description:
      'Glossy crinkle tops, deep espresso notes, and truffle-soft centres baked in small batches.',
    to: '/menu?category=brownies',
    image: '/images/fudge-brownies.jpg',
    cta: 'Shop Brownies',
  },
  {
    title: 'Caramel Blondies',
    eyebrow: 'Browned Butter & Pecans',
    description:
      'Golden muscovado butterscotch squares drizzled with salted amber caramel and speculoos.',
    to: '/menu?category=blondies',
    image: '/images/caramel-blondies.jpg',
    cta: 'Shop Blondies',
  },
  {
    title: 'Assorted Brownie Boxes',
    eyebrow: 'Boxes of 4, 6 & 12',
    description:
      'Ribbon-tied keepsake boxes pairing signature dark brownies and blondies for effortless gifting.',
    to: '/boxes',
    image: '/images/assorted-box.jpg',
    cta: 'Shop Boxes',
  },
];

const SPECIAL_OFFERS = [
  {
    badge: 'Opening Offer · 15% Off',
    code: 'SWEETFIX15',
    title: 'First Assorted Box Welcome',
    description:
      'Enjoy 15% off your very first Box of 6 or Box of 12—crafted fresh to order from our home studio.',
    ctaLabel: 'Explore Boxes',
    to: '/boxes',
    surface: 'espresso' as const,
  },
  {
    badge: 'Complimentary Upgrade',
    code: 'GIFTNOTE',
    title: 'Handwritten Wax-Sealed Tasting Card',
    description:
      'Every assorted gift box booked this month includes a complimentary linen tasting card and satin ribbon.',
    ctaLabel: 'Shop Gifting',
    to: '/menu?category=assorted-boxes',
    surface: 'linen' as const,
  },
  {
    badge: 'Weekend Quartet Bundle',
    code: 'SWEETPAIR',
    title: 'Pair Any Brownie & Blondie Box',
    description:
      'Reserve any fudge brownie quartet alongside a caramel blondie quartet for cozy weekend sharing.',
    ctaLabel: 'Build Your Pair',
    to: '/menu',
    surface: 'ivory' as const,
  },
];

const PLACEHOLDER_REVIEWS = [
  {
    id: 'rev-1',
    reviewer: 'Sample Customer A.',
    occasion: 'Placeholder · Signature Tasting Box (6)',
    quote:
      '“Placeholder review: The crackly dark chocolate crust and warm brown-butter blondies tasted straight out of a boutique patisserie.”',
  },
  {
    id: 'rev-2',
    reviewer: 'Sample Customer B.',
    occasion: 'Placeholder · Celebration Dozen (12)',
    quote:
      '“Placeholder review: Ordered an assorted dozen for our family dinner—every square arrived fudgy, richly aromatic, and thoughtfully boxed.”',
  },
  {
    id: 'rev-3',
    reviewer: 'Sample Customer C.',
    occasion: 'Placeholder · Eggless Fudge Quartet',
    quote:
      '“Placeholder review: Hard to believe the eggless batch is just as velvety and rich. Already planning our next weekend box.”',
  },
];

const INSTAGRAM_GALLERY = [
  {
    id: 'ig-1',
    src: '/images/hero-brownies.jpg',
    alt: 'Freshly baked Belgian dark chocolate fudge brownie stack',
    caption: 'Warm morning tray pull — 70% dark couverture.',
  },
  {
    id: 'ig-2',
    src: '/images/fudge-brownies.jpg',
    alt: 'Salted espresso and toasted walnut brownie squares',
    caption: 'Toasted walnuts & flaky sea salt crunch.',
  },
  {
    id: 'ig-3',
    src: '/images/caramel-blondies.jpg',
    alt: 'Golden brown-butter pecan blondies with salted caramel drizzle',
    caption: 'Amber caramel ribbon over brown-butter blondies.',
  },
  {
    id: 'ig-4',
    src: '/images/assorted-box.jpg',
    alt: 'Assorted brownie and blondie gift box tied with caramel ribbon',
    caption: 'Ribbon-tied keepsake boxes ready for dispatch.',
  },
];

export function HomePage() {
  useDocumentTitle('Happiness in Every Bite');
  const { products } = useCatalog();
  const [isLoadingBestsellers, setIsLoadingBestsellers] = useState(true);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setIsLoadingBestsellers(false);
    }, 320);
    return () => window.clearTimeout(timer);
  }, []);

  const bestsellingBakes = products.filter((item) => item.isFeatured).slice(0, 3);

  const handleContactSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setContactSubmitted(true);
  };

  return (
    <div className="space-y-20 pb-20 sm:space-y-24 sm:pb-24">
      {/* 1. Premium Brownie Hero Banner */}
      <section className="relative overflow-hidden border-b border-espresso/10 bg-ivory pt-8 pb-14 sm:pt-12 sm:pb-20">
        <Container size="wide">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="space-y-6 lg:col-span-6"
            >
              <Badge tone="caramel">
                <Sparkles className="h-3.5 w-3.5" />
                The Sweet Fix – Home Bakes
              </Badge>

              <div className="space-y-3">
                <h1 className="font-serif text-4xl font-semibold leading-[1.08] text-espresso sm:text-5xl lg:text-6xl">
                  Happiness in Every Bite.
                </h1>
                <p className="font-serif text-xl italic text-caramel sm:text-2xl">
                  Your daily dose of sweet cravings.
                </p>
              </div>

              <p className="max-w-xl text-sm leading-relaxed text-espresso/80 sm:text-base">
                Small-batch Belgian fudge brownies, brown-butter caramel blondies, and curated
                assorted brownie boxes—baked fresh in our home kitchen with zero shortcuts.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Button to="/menu" variant="primary" size="lg">
                  Shop Now
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button href="#bestsellers" variant="secondary" size="lg">
                  Explore Menu
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-espresso/12 pt-6 sm:max-w-md">
                <div>
                  <p className="font-serif text-2xl font-semibold text-espresso">70%</p>
                  <p className="text-xs text-espresso/70">Belgian Cocoa</p>
                </div>
                <div>
                  <p className="font-serif text-2xl font-semibold text-espresso">Small</p>
                  <p className="text-xs text-espresso/70">Daily Batches</p>
                </div>
                <div>
                  <p className="font-serif text-2xl font-semibold text-espresso">100%</p>
                  <p className="text-xs text-espresso/70">Real Butter</p>
                </div>
              </div>
            </motion.div>

            {/* Hero Photography Frame */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.08 }}
              className="lg:col-span-6"
            >
              <div className="relative overflow-hidden rounded-3xl border border-espresso/12 bg-linen p-3 shadow-[var(--shadow-elevated)] sm:p-4">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
                  <ImageWithSkeleton
                    src="/images/hero-brownies.jpg"
                    alt="Rich Belgian dark chocolate fudge brownies stacked on linen parchment"
                    loading="eager"
                    wrapperClassName="h-full w-full"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/60 via-transparent to-transparent" />
                  <div className="absolute right-4 bottom-4 left-4 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-ivory/20 bg-espresso/85 p-4 text-ivory backdrop-blur-sm">
                    <div>
                      <p className="text-[10px] font-semibold tracking-[0.2em] text-caramel uppercase">
                        Fresh Today
                      </p>
                      <p className="font-serif text-lg font-semibold text-ivory">
                        Belgian 70% Dark Fudge Brownies
                      </p>
                    </div>
                    <Button to="/boxes" variant="primary" size="sm">
                      Box of 6 &amp; 12
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </Container>
      </section>

      {/* 2. Bestselling Brownies */}
      <section id="bestsellers" className="scroll-mt-24">
        <Container size="wide" className="space-y-10">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <SectionHeading
              eyebrow="Most Loved Squares"
              title="Bestselling Brownies &amp; Signatures"
              description="Baked to order in small trays—from molten dark chocolate fudge to nutty brown-butter blondies."
            />
            <Button to="/menu" variant="outline" size="md" className="self-start sm:self-auto">
              View Full Menu
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {isLoadingBestsellers
              ? Array.from({ length: 3 }).map((_, idx) => <ProductCardSkeleton key={idx} />)
              : bestsellingBakes.map((product, index) => (
                  <ProductCard key={product.id} product={product} index={index} />
                ))}
          </div>
        </Container>
      </section>

      {/* 3. Product Categories */}
      <section id="categories" className="scroll-mt-24">
        <Container size="wide" className="space-y-10">
          <SectionHeading
            eyebrow="Curated Bake Collections"
            title="Explore by Category"
            description="Choose single-flavour quartets or build an assortment across our signature house textures."
            align="center"
          />

          <div className="grid gap-6 md:grid-cols-3">
            {PRODUCT_CATEGORIES.map((cat, idx) => (
              <motion.div
                key={cat.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08 }}
              >
                <Card padded={false} className="group flex h-full flex-col overflow-hidden">
                  <div className="relative aspect-[16/10] overflow-hidden">
                    <ImageWithSkeleton
                      src={cat.image}
                      alt={cat.title}
                      wrapperClassName="h-full w-full"
                      className="transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-espresso/45 via-transparent to-transparent" />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold tracking-[0.2em] text-caramel uppercase">
                        {cat.eyebrow}
                      </p>
                      <h3 className="font-serif text-2xl font-semibold text-espresso">
                        {cat.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-espresso/75">{cat.description}</p>
                    </div>
                    <div className="mt-6">
                      <Button to={cat.to} variant="secondary" size="sm" fullWidth>
                        {cat.cta}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </Container>
      </section>

      {/* 4. Special Offers */}
      <section id="offers" className="scroll-mt-24">
        <Container size="wide" className="space-y-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              eyebrow="Opening Celebrations"
              title="Special Offers &amp; Box Perks"
              description="Celebrate our home kitchen launch with curated box savings and thoughtful gifting extras."
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {SPECIAL_OFFERS.map((offer) => {
              const isEspresso = offer.surface === 'espresso';
              return (
                <Card
                  key={offer.code}
                  surface={offer.surface}
                  className="flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={isEspresso ? 'caramel' : 'linen'}>
                        <Tag className="h-3 w-3" />
                        {offer.badge}
                      </Badge>
                      <span
                        className={
                          isEspresso
                            ? 'rounded-md border border-ivory/20 px-2.5 py-0.5 font-mono text-[11px] text-linen'
                            : 'rounded-md border border-espresso/15 bg-ivory px-2.5 py-0.5 font-mono text-[11px] text-espresso'
                        }
                      >
                        {offer.code}
                      </span>
                    </div>
                    <h3
                      className={
                        isEspresso
                          ? 'font-serif text-2xl font-semibold text-ivory'
                          : 'font-serif text-2xl font-semibold text-espresso'
                      }
                    >
                      {offer.title}
                    </h3>
                    <p
                      className={
                        isEspresso
                          ? 'text-sm leading-relaxed text-linen/80'
                          : 'text-sm leading-relaxed text-espresso/75'
                      }
                    >
                      {offer.description}
                    </p>
                  </div>
                  <Button
                    to={offer.to}
                    variant={isEspresso ? 'primary' : 'secondary'}
                    size="sm"
                    fullWidth
                  >
                    {offer.ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Card>
              );
            })}
          </div>
        </Container>
      </section>

      <Container size="wide">
        <Divider label="From Our Home Kitchen" />
      </Container>

      {/* 5. About Our Home Bakery */}
      <section id="about" className="scroll-mt-24">
        <Container size="wide">
          <div className="grid items-center gap-10 rounded-3xl border border-espresso/10 bg-linen/70 p-6 sm:p-10 lg:grid-cols-12 lg:p-12">
            <div className="overflow-hidden rounded-2xl border border-espresso/10 lg:col-span-5">
              <ImageWithSkeleton
                src="/images/fudge-brownies.jpg"
                alt="Handcrafted brownies from The Sweet Fix home kitchen"
                wrapperClassName="aspect-[4/3] w-full"
              />
            </div>

            <div className="space-y-6 lg:col-span-7">
              <SectionHeading
                eyebrow="About Our Home Bakery"
                title="Slow-baked from scratch, never mass-produced."
                description="At The Sweet Fix – Home Bakes, every square begins with browned cultured butter, 70% European dark couverture, and unrefined muscovado sugar—whisked in small trays so every bite delivers warmth and depth."
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-espresso/10 bg-ivory p-4">
                  <Flame className="h-5 w-5 text-caramel" />
                  <h3 className="mt-2 font-serif text-base font-semibold text-espresso">
                    Small-Batch Ovens
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-espresso/75">
                    Baked fresh daily for crackly crusts and fudgy centres.
                  </p>
                </div>
                <div className="rounded-2xl border border-espresso/10 bg-ivory p-4">
                  <Award className="h-5 w-5 text-caramel" />
                  <h3 className="mt-2 font-serif text-base font-semibold text-espresso">
                    Pure Couverture
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-espresso/75">
                    Zero compound chocolate, artificial mixes, or preservatives.
                  </p>
                </div>
                <div className="rounded-2xl border border-espresso/10 bg-ivory p-4">
                  <Gift className="h-5 w-5 text-caramel" />
                  <h3 className="mt-2 font-serif text-base font-semibold text-espresso">
                    Eggless Friendly
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-espresso/75">
                    Dedicated eggless recipes crafted with identical richness.
                  </p>
                </div>
              </div>

              <div>
                <Button to="/about" variant="primary" size="md">
                  Read Our Full Story
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 6. Customer Reviews Section (Clearly Labelled Placeholders) */}
      <section id="reviews" className="scroll-mt-24">
        <Container size="wide" className="space-y-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              eyebrow="Kind Words"
              title="Customer Love &amp; Tasting Notes"
              description="Preview layout for upcoming verified buyer testimonials."
            />
            <Badge tone="caramel" className="self-start sm:self-auto">
              Placeholder Reviews · Verified Reviews Coming Soon
            </Badge>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {PLACEHOLDER_REVIEWS.map((review) => (
              <Card key={review.id} surface="ivory" className="flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 text-caramel" aria-label="Placeholder 5 out of 5 rating">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className="h-4 w-4 fill-caramel text-caramel" />
                      ))}
                    </div>
                    <Badge tone="linen">Placeholder</Badge>
                  </div>
                  <Quote className="h-5 w-5 text-caramel/65" />
                  <p className="text-sm leading-relaxed text-espresso/85">{review.quote}</p>
                </div>
                <div className="border-t border-espresso/10 pt-3">
                  <p className="font-serif text-base font-semibold text-espresso">
                    {review.reviewer}
                  </p>
                  <p className="text-xs text-espresso/65">{review.occasion}</p>
                </div>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      {/* 7. Bulk Order & Custom Cake Enquiry Section */}
      <section id="bulk-custom" className="scroll-mt-24">
        <Container size="wide">
          <div className="overflow-hidden rounded-3xl bg-espresso text-ivory shadow-[var(--shadow-elevated)]">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="space-y-5 p-7 sm:p-10 lg:col-span-7 lg:p-12">
                <Badge tone="caramel">
                  <CakeSlice className="h-3.5 w-3.5" />
                  Bulk Orders &amp; Custom Cakes
                </Badge>
                <h2 className="font-serif text-3xl font-semibold leading-tight text-ivory sm:text-4xl">
                  Planning a celebration, wedding favour, or corporate gifting drop?
                </h2>
                <p className="text-sm leading-relaxed text-linen/85 sm:text-base">
                  From 20+ ribbon-tied assorted brownie hampers to bespoke layered brownie cakes and
                  celebration slabs, we tailor flavours, eggless batches, and custom message cards.
                </p>

                <div className="grid gap-3 pt-1 sm:grid-cols-3">
                  <div className="rounded-xl border border-ivory/15 bg-ivory/5 p-3.5">
                    <p className="text-[11px] font-semibold tracking-wider text-caramel uppercase">
                      Bulk Boxes
                    </p>
                    <p className="mt-1 text-xs text-linen/85">15 to 200+ custom keepsake boxes</p>
                  </div>
                  <div className="rounded-xl border border-ivory/15 bg-ivory/5 p-3.5">
                    <p className="text-[11px] font-semibold tracking-wider text-caramel uppercase">
                      Custom Cakes
                    </p>
                    <p className="mt-1 text-xs text-linen/85">Fudge brownie towers &amp; slabs</p>
                  </div>
                  <div className="rounded-xl border border-ivory/15 bg-ivory/5 p-3.5">
                    <p className="text-[11px] font-semibold tracking-wider text-caramel uppercase">
                      Lead Time
                    </p>
                    <p className="mt-1 text-xs text-linen/85">48–72 hours advance booking</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Button href="#contact" variant="primary" size="lg">
                    Request Custom Quote
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button to="/contact" variant="outline" size="lg">
                    Open Full Enquiry Page
                  </Button>
                </div>
              </div>

              <div className="h-full lg:col-span-5">
                <ImageWithSkeleton
                  src="/images/assorted-box.jpg"
                  alt="Assorted brownie gift boxes prepared for bulk celebrations"
                  wrapperClassName="aspect-[4/3] h-full w-full lg:aspect-auto"
                />
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 8. Instagram Integration (@the_sweet_fix_20) */}
      <section id="instagram" className="scroll-mt-24">
        <Container size="wide" className="space-y-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              eyebrow="Fresh From Our Feed"
              title="Follow @the_sweet_fix_20"
              description="Daily oven pulls, molten caramel swirls, and custom gift boxes straight from our studio."
            />
            <Button
              href="https://www.instagram.com/the_sweet_fix_20/"
              target="_blank"
              rel="noreferrer"
              variant="secondary"
              size="md"
              className="self-start sm:self-auto"
            >
              <Instagram className="h-4 w-4" />
              @the_sweet_fix_20
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {INSTAGRAM_GALLERY.map((post) => (
              <a
                key={post.id}
                href="https://www.instagram.com/the_sweet_fix_20/"
                target="_blank"
                rel="noreferrer"
                className="group relative overflow-hidden rounded-2xl border border-espresso/10 bg-linen shadow-[var(--shadow-card)]"
              >
                <div className="aspect-square overflow-hidden">
                  <ImageWithSkeleton
                    src={post.src}
                    alt={post.alt}
                    wrapperClassName="h-full w-full"
                    className="transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/85 via-espresso/45 to-transparent p-3.5 text-ivory opacity-95 transition-opacity sm:p-4">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-caramel uppercase">
                    <Instagram className="h-3 w-3" />
                    @the_sweet_fix_20
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-ivory/95">{post.caption}</p>
                </div>
              </a>
            ))}
          </div>
        </Container>
      </section>

      {/* 9. Contact Section */}
      <section id="contact" className="scroll-mt-24">
        <Container size="wide">
          <div className="grid gap-8 rounded-3xl border border-espresso/12 bg-linen/65 p-6 sm:p-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <SectionHeading
                eyebrow="Contact &amp; Enquiries"
                title="Say Hello to Our Kitchen"
                description="Have a flavour question, bulk box request, or custom cake idea? Send us a message anytime."
              />

              <div className="space-y-4 text-sm text-espresso/85">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                  <div>
                    <p className="font-semibold text-espresso">Email</p>
                    <p>hello@thesweetfix.bake</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Instagram className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                  <div>
                    <p className="font-semibold text-espresso">Instagram</p>
                    <a
                      href="https://www.instagram.com/the_sweet_fix_20/"
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-caramel underline-offset-4 hover:text-caramel"
                    >
                      @the_sweet_fix_20
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                  <div>
                    <p className="font-semibold text-espresso">Baking Hours</p>
                    <p>Tuesday – Sunday · 9:30 AM – 7:30 PM</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                  <div>
                    <p className="font-semibold text-espresso">Studio Dispatch</p>
                    <p>Small-batch pre-orders &amp; local pickup</p>
                  </div>
                </div>
              </div>
            </div>

            <Card surface="ivory" className="lg:col-span-7">
              {contactSubmitted ? (
                <div className="flex flex-col items-start gap-4 py-8">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-caramel/15 text-caramel">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-espresso">
                    Enquiry Received (Preview)
                  </h3>
                  <p className="text-sm text-espresso/75">
                    Thank you for reaching out to The Sweet Fix – Home Bakes. Live form delivery
                    will connect when Supabase is integrated.
                  </p>
                  <Button type="button" variant="secondary" onClick={() => setContactSubmitted(false)}>
                    Send Another Message
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input label="Full Name" placeholder="Ananya Rao" required />
                    <Input
                      label="Email Address"
                      type="email"
                      placeholder="ananya@example.com"
                      required
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Enquiry Type"
                      placeholder="Bulk Boxes / Custom Cake / Tasting"
                    />
                    <Input label="Preferred Date" type="date" />
                  </div>
                  <Textarea
                    label="Your Message"
                    rows={4}
                    placeholder="Tell us about your flavours, box count, or eggless preferences..."
                    required
                  />
                  <Button type="submit" variant="primary" size="md">
                    Send Enquiry
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </Container>
      </section>
    </div>
  );
}
