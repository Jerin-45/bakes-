import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CreditCard,
  MapPin,
  Package,
  ShoppingBag,
  Store,
  Tag,
  Ticket,
  Truck,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge, Button, Card, Container, Divider, Input, SectionHeading, Skeleton, Textarea } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { cn } from '@shared/lib/cn';
import { formatCurrency } from '@shared/lib/formatters';
import {
  validateEmail,
  validateFullName,
  validateMobileNumber,
} from '@shared/lib/validation';
import {
  fetchActiveDeliveryZones,
  fetchCheckoutSettings,
  fetchDailyCapacity,
  submitOrderAtomic,
  type CheckoutSettings,
  type DailyCapacityStatus,
  type DeliveryZoneOption,
} from '@shared/services/checkoutService';
import {
  validateCartWithBackend,
  type BackendCartPricing,
} from '@shared/services/promotionsService';

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

interface CheckoutFieldErrors {
  customerName?: string | null;
  mobile?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  doorNumber?: string | null;
  streetName?: string | null;
  area?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  preferredDate?: string | null;
  timeSlot?: string | null;
}

export function CheckoutPage() {
  useDocumentTitle('Checkout');
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile } = useAuth();
  const { items, syncRemoteCart } = useCart();
  const { products, refreshCatalog } = useCatalog();

  const initialCoupon = (location.state as { couponCode?: string } | null)?.couponCode ?? '';

  const [settings, setSettings] = useState<CheckoutSettings | null>(null);
  const [zones, setZones] = useState<DeliveryZoneOption[]>([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  // Form state
  const [fulfillmentType, setFulfillmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [customerName, setCustomerName] = useState(profile?.fullName ?? '');
  const [mobile, setMobile] = useState(profile?.phone ?? '');
  const [sameAsMobile, setSameAsMobile] = useState(true);
  const [whatsapp, setWhatsapp] = useState(profile?.phone ?? '');
  const [email, setEmail] = useState(profile?.email ?? user?.email ?? '');

  const [doorNumber, setDoorNumber] = useState('');
  const [streetName, setStreetName] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [landmark, setLandmark] = useState('');

  const [preferredDate, setPreferredDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');

  // Capacity & Coupon & Backend Pricing
  const [capacityStatus, setCapacityStatus] = useState<DailyCapacityStatus | null>(null);
  const [couponInput, setCouponInput] = useState(initialCoupon);
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(
    initialCoupon ? initialCoupon.trim().toUpperCase() : null
  );
  const [pricing, setPricing] = useState<BackendCartPricing | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Duplicate-click / double-submit protection
  const idempotencyKeyRef = useRef<string>(crypto.randomUUID());
  const inFlightRef = useRef<boolean>(false);

  const detailedItems = useMemo(
    () =>
      items
        .map((entry) => {
          const product = products.find((p) => p.dbId === entry.productId);
          return product ? { ...entry, product } : null;
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null),
    [items, products]
  );

  const totalUnitsInBag = detailedItems.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (profile?.fullName && !customerName) setCustomerName(profile.fullName);
    if (profile?.phone && !mobile) {
      setMobile(profile.phone);
      if (sameAsMobile) setWhatsapp(profile.phone);
    }
    if ((profile?.email || user?.email) && !email) {
      setEmail(profile?.email ?? user?.email ?? '');
    }
  }, [profile, user, customerName, mobile, sameAsMobile, email]);

  useEffect(() => {
    if (sameAsMobile) {
      setWhatsapp(mobile);
    }
  }, [sameAsMobile, mobile]);

  useEffect(() => {
    let active = true;
    setLoadingInit(true);
    Promise.all([fetchCheckoutSettings(), fetchActiveDeliveryZones()])
      .then(([s, z]) => {
        if (!active) return;
        setSettings(s);
        setZones(z);

        if (!s.deliveryEnabled && s.pickupEnabled) {
          setFulfillmentType('pickup');
        }
        const minDateStr = addDaysIso(s.preorderLeadDays);
        setPreferredDate(minDateStr);
        if (s.availableTimeSlots.length > 0) {
          setTimeSlot(s.availableTimeSlots[0]);
        }
      })
      .catch((err) => {
        if (active) {
          setInitError(err instanceof Error ? err.message : 'Unable to load checkout settings.');
        }
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Load daily baking capacity when preferredDate changes
  useEffect(() => {
    if (!preferredDate) return;
    fetchDailyCapacity(preferredDate)
      .then((cap) => setCapacityStatus(cap))
      .catch(() => setCapacityStatus(null));
  }, [preferredDate]);

  // Re-validate pricing on backend whenever cart, fulfillment, PIN code, or coupon changes
  const refreshBackendPricing = useCallback(
    async (couponToUse: string | null) => {
      if (detailedItems.length === 0) {
        setPricing(null);
        return;
      }
      try {
        const res = await validateCartWithBackend(
          couponToUse,
          null,
          fulfillmentType,
          fulfillmentType === 'delivery' ? postalCode : null
        );
        if (couponToUse && !res.valid) {
          setCouponFeedback({ type: 'error', text: res.message });
          setAppliedCoupon(null);
          const cleanRes = await validateCartWithBackend(
            null,
            null,
            fulfillmentType,
            fulfillmentType === 'delivery' ? postalCode : null
          );
          setPricing(cleanRes);
        } else {
          setPricing(res);
          if (couponToUse && res.valid) {
            setCouponFeedback({ type: 'success', text: res.message });
          }
        }
      } catch (err) {
        setCouponFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to verify pricing.',
        });
      }
    },
    [detailedItems.length, fulfillmentType, postalCode]
  );

  useEffect(() => {
    void refreshBackendPricing(appliedCoupon);
  }, [refreshBackendPricing, appliedCoupon, items]);

  const handleApplyCoupon = async () => {
    setCouponFeedback(null);
    const cleaned = couponInput.trim().toUpperCase();
    if (!cleaned) {
      setCouponFeedback({ type: 'error', text: 'Enter a coupon code to apply.' });
      return;
    }
    setAppliedCoupon(cleaned);
    await refreshBackendPricing(cleaned);
  };

  const handleRemoveCoupon = async () => {
    setCouponInput('');
    setAppliedCoupon(null);
    setCouponFeedback(null);
    await refreshBackendPricing(null);
  };

  const matchingZone = useMemo(() => {
    if (fulfillmentType === 'pickup' || zones.length === 0) return null;
    const pin = postalCode.trim();
    if (!pin) return null;
    const exact = zones.find((z) => z.postalCodes.includes(pin));
    if (exact) return exact;
    return zones.find((z) => z.postalCodes.length === 0) ?? null;
  }, [fulfillmentType, zones, postalCode]);

  const handlePlaceOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlightRef.current || submitting) return;

    setSubmitError(null);

    const effectiveWhatsapp = sameAsMobile ? mobile : whatsapp;

    const errors: CheckoutFieldErrors = {
      customerName: validateFullName(customerName),
      mobile: validateMobileNumber(mobile),
      whatsapp: validateMobileNumber(effectiveWhatsapp),
      email: validateEmail(email),
      preferredDate: preferredDate ? null : 'Preferred date is required.',
      timeSlot: timeSlot ? null : 'Please select a delivery/pickup time slot.',
    };

    if (fulfillmentType === 'delivery') {
      errors.doorNumber = doorNumber.trim() ? null : 'Door number is required.';
      errors.streetName = streetName.trim() ? null : 'Street name is required.';
      errors.area = area.trim() ? null : 'Area is required.';
      errors.city = city.trim() ? null : 'City is required.';
      errors.state = stateName.trim() ? null : 'State is required.';
      errors.postalCode = /^\d{5,6}$/.test(postalCode.trim())
        ? null
        : 'Enter a valid 5–6 digit PIN code.';
    }

    setFieldErrors(errors);
    if (Object.values(errors).some(Boolean)) {
      return;
    }

    if (capacityStatus && totalUnitsInBag > capacityStatus.remainingUnits) {
      setSubmitError(
        `Only ${capacityStatus.remainingUnits} baking unit(s) remain for ${preferredDate}. Please select another date.`
      );
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);

    try {
      const created = await submitOrderAtomic({
        idempotencyKey: idempotencyKeyRef.current,
        fulfillmentType,
        customerName,
        mobile,
        whatsapp: effectiveWhatsapp,
        email,
        doorNumber: fulfillmentType === 'delivery' ? doorNumber : undefined,
        streetName: fulfillmentType === 'delivery' ? streetName : undefined,
        area: fulfillmentType === 'delivery' ? area : undefined,
        city: fulfillmentType === 'delivery' ? city : undefined,
        state: fulfillmentType === 'delivery' ? stateName : undefined,
        postalCode: fulfillmentType === 'delivery' ? postalCode : undefined,
        landmark: fulfillmentType === 'delivery' ? landmark : undefined,
        preferredDate,
        timeSlot,
        specialInstructions,
        couponCode: appliedCoupon,
        paymentMethod: 'offline_test',
      });

      await Promise.all([syncRemoteCart(), refreshCatalog()]);
      navigate(`/order-confirmation/${created.orderNumber}`, { replace: true });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to place your order. Please review your details and try again.'
      );
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return (
      <Container size="wide" className="py-12">
        <div className="grid gap-8 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-2xl lg:col-span-8" />
          <Skeleton className="h-80 rounded-2xl lg:col-span-4" />
        </div>
      </Container>
    );
  }

  if (initError || !settings) {
    return (
      <Container size="narrow" className="py-16">
        <Card surface="linen" className="space-y-3 p-8 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-caramel" />
          <h1 className="font-serif text-2xl font-semibold text-espresso">Checkout Unavailable</h1>
          <p className="text-sm text-espresso/75">{initError ?? 'Unable to load store settings.'}</p>
          <Button to="/cart" variant="primary" size="md">
            Return to Cart
          </Button>
        </Card>
      </Container>
    );
  }

  if (detailedItems.length === 0) {
    return (
      <Container size="narrow" className="py-16">
        <Card surface="linen" className="flex flex-col items-center py-12 text-center">
          <ShoppingBag className="h-8 w-8 text-caramel" />
          <h1 className="mt-4 font-serif text-2xl font-semibold text-espresso">
            Your shopping cart is empty
          </h1>
          <p className="mt-2 text-sm text-espresso/75">
            Add freshly baked brownies, blondies, or assorted boxes before checking out.
          </p>
          <Button to="/menu" variant="primary" size="md" className="mt-6">
            Browse Menu
          </Button>
        </Card>
      </Container>
    );
  }

  const minDate = addDaysIso(settings.preorderLeadDays);
  const maxDate = addDaysIso(settings.maxPreorderDays);

  return (
    <div className="py-10 sm:py-16">
      <Container size="wide" className="space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <SectionHeading
            eyebrow="Pre-Order Checkout"
            title="Complete Your Sweet Fix Order"
            description="All delivery zones, baking capacity limits, stock levels, and coupons are verified atomically on our backend."
          />
          <Link
            to="/cart"
            className="inline-flex items-center gap-2 text-xs font-medium tracking-wider text-espresso/75 uppercase hover:text-espresso"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Cart
          </Link>
        </div>

        {!settings.acceptingOrders && (
          <Card surface="linen" className="flex items-start gap-3 p-5 text-sm text-espresso">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-caramel" />
            <div>
              <p className="font-semibold">Kitchen Temporarily Paused</p>
              <p className="text-xs text-espresso/75">
                The Sweet Fix is not accepting new orders at this moment. Please check back soon.
              </p>
            </div>
          </Card>
        )}

        <form onSubmit={(e) => void handlePlaceOrder(e)} noValidate>
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Left Column: Checkout Form */}
            <div className="space-y-6 lg:col-span-8">
              {/* 1. Fulfillment Mode (Admin Controlled) */}
              <Card surface="ivory" className="space-y-4">
                <h2 className="font-serif text-xl font-semibold text-espresso">
                  1. Fulfillment Method
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {settings.deliveryEnabled && (
                    <button
                      type="button"
                      onClick={() => setFulfillmentType('delivery')}
                      className={cn(
                        'flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer',
                        fulfillmentType === 'delivery'
                          ? 'border-caramel bg-linen ring-2 ring-caramel/25'
                          : 'border-espresso/15 bg-ivory hover:bg-linen/50'
                      )}
                    >
                      <Truck className="mt-0.5 h-5 w-5 shrink-0 text-caramel" />
                      <div>
                        <p className="font-serif text-base font-semibold text-espresso">
                          Home Delivery
                        </p>
                        <p className="text-xs text-espresso/75">
                          Delivered within active PIN code zones
                        </p>
                      </div>
                    </button>
                  )}

                  {settings.pickupEnabled && (
                    <button
                      type="button"
                      onClick={() => setFulfillmentType('pickup')}
                      className={cn(
                        'flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer',
                        fulfillmentType === 'pickup'
                          ? 'border-caramel bg-linen ring-2 ring-caramel/25'
                          : 'border-espresso/15 bg-ivory hover:bg-linen/50'
                      )}
                    >
                      <Store className="mt-0.5 h-5 w-5 shrink-0 text-caramel" />
                      <div>
                        <p className="font-serif text-base font-semibold text-espresso">
                          Studio Self-Pickup
                        </p>
                        <p className="text-xs text-espresso/75">
                          Collect fresh from our home kitchen (₹0 delivery)
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              </Card>

              {/* 2. Customer Contact Details */}
              <Card surface="ivory" className="space-y-4">
                <h2 className="font-serif text-xl font-semibold text-espresso">
                  2. Customer Details
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Customer Full Name"
                    placeholder="Ananya Rao"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    error={fieldErrors.customerName}
                    required
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="ananya@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={fieldErrors.email}
                    required
                  />
                  <Input
                    label="Mobile Number"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    error={fieldErrors.mobile}
                    required
                  />
                  <div className="space-y-1.5">
                    <Input
                      label="WhatsApp Number"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={sameAsMobile ? mobile : whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      disabled={sameAsMobile}
                      error={fieldErrors.whatsapp}
                      required
                    />
                    <label className="inline-flex items-center gap-2 text-xs text-espresso/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sameAsMobile}
                        onChange={(e) => setSameAsMobile(e.target.checked)}
                        className="h-3.5 w-3.5 accent-caramel"
                      />
                      Same as mobile number
                    </label>
                  </div>
                </div>
              </Card>

              {/* 3. Delivery Address (shown when Delivery selected) */}
              {fulfillmentType === 'delivery' && (
                <Card surface="ivory" className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-xl font-semibold text-espresso">
                      3. Delivery Address
                    </h2>
                    {postalCode.trim().length >= 5 && (
                      <Badge tone={matchingZone ? 'caramel' : 'linen'}>
                        <MapPin className="h-3 w-3" />
                        {matchingZone
                          ? `${matchingZone.name} · ${formatCurrency(matchingZone.deliveryFee)}`
                          : 'PIN not covered'}
                      </Badge>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Door Number / Flat"
                      placeholder="Flat 4B, Ivory Residency"
                      value={doorNumber}
                      onChange={(e) => setDoorNumber(e.target.value)}
                      error={fieldErrors.doorNumber}
                      required
                    />
                    <Input
                      label="Street Name"
                      placeholder="12th Main Road"
                      value={streetName}
                      onChange={(e) => setStreetName(e.target.value)}
                      error={fieldErrors.streetName}
                      required
                    />
                    <Input
                      label="Area / Locality"
                      placeholder="Indiranagar"
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      error={fieldErrors.area}
                      required
                    />
                    <Input
                      label="Landmark (Optional)"
                      placeholder="Near Park"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                    />
                    <Input
                      label="City"
                      placeholder="Bengaluru"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      error={fieldErrors.city}
                      required
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label="State"
                        placeholder="Karnataka"
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        error={fieldErrors.state}
                        required
                      />
                      <Input
                        label="PIN Code"
                        placeholder="560038"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        error={fieldErrors.postalCode}
                        required
                      />
                    </div>
                  </div>
                </Card>
              )}

              {/* 4. Pre-Order Date, Time Slot & Special Instructions */}
              <Card surface="ivory" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-xl font-semibold text-espresso">
                    {fulfillmentType === 'delivery' ? '4.' : '3.'} Pre-Order Schedule &amp; Notes
                  </h2>
                  {capacityStatus && (
                    <Badge tone={capacityStatus.isFull ? 'espresso' : 'caramel'}>
                      <Calendar className="h-3 w-3" />
                      {capacityStatus.isFull
                        ? 'Daily baking capacity full'
                        : `${capacityStatus.remainingUnits} of ${capacityStatus.capacity} bake units left`}
                    </Badge>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label={
                      fulfillmentType === 'delivery'
                        ? 'Preferred Delivery Date'
                        : 'Preferred Pickup Date'
                    }
                    type="date"
                    min={minDate}
                    max={maxDate}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    error={fieldErrors.preferredDate}
                    hint={`Pre-order window: ${minDate} to ${maxDate}`}
                    required
                  />

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium tracking-wide text-espresso">
                      Available Time Slot
                    </label>
                    <select
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full rounded-xl border border-espresso/20 bg-ivory px-4 py-2.5 text-sm text-espresso focus:border-caramel focus:outline-none"
                    >
                      {settings.availableTimeSlots.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.timeSlot && (
                      <p className="text-xs font-medium text-caramel">{fieldErrors.timeSlot}</p>
                    )}
                  </div>
                </div>

                <Textarea
                  label="Special Instructions (Optional)"
                  rows={3}
                  placeholder="Eggless request, handwritten gift card message, gate instructions..."
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                />
              </Card>

              {/* 5. Payment Option (Admin-Controlled Offline Test Mode) */}
              <Card surface="ivory" className="space-y-3">
                <h2 className="font-serif text-xl font-semibold text-espresso">
                  {fulfillmentType === 'delivery' ? '5.' : '4.'} Payment Method
                </h2>
                {settings.offlinePaymentEnabled ? (
                  <div className="flex items-start gap-3 rounded-2xl border border-caramel bg-linen/80 p-4">
                    <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-caramel" />
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-espresso">
                        {settings.offlinePaymentLabel}
                      </p>
                      <p className="text-xs text-espresso/75">
                        Your order is created atomically in Cloud Firestore and visible immediately in the
                        Admin Dashboard. Online payment gateway integration will be added next.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 rounded-xl border border-espresso/20 bg-linen p-4 text-xs text-espresso">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                    <span>
                      Offline test payment is currently disabled by the administrator.
                    </span>
                  </div>
                )}
              </Card>
            </div>

            {/* Right Column: Backend-Verified Summary */}
            <div className="lg:col-span-4">
              <Card surface="linen" className="sticky top-24 space-y-5 p-6">
                <h2 className="font-serif text-2xl font-semibold text-espresso">Order Summary</h2>

                <div className="space-y-2.5 text-xs">
                  {detailedItems.map(({ product, quantity }) => (
                    <div key={product.dbId} className="flex items-center justify-between gap-2">
                      <span className="text-espresso/85">
                        <Package className="mr-1.5 inline h-3.5 w-3.5 text-caramel" />
                        {product.name} × {quantity}
                      </span>
                      <span className="shrink-0 font-medium text-espresso">
                        {formatCurrency(product.offerPrice * quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <Divider />

                {/* Coupon */}
                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-espresso">
                    <Ticket className="h-3.5 w-3.5 text-caramel" />
                    Coupon Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter code"
                      className="min-w-0 flex-1 rounded-xl border border-espresso/20 bg-ivory px-3 py-2 font-mono text-xs text-espresso focus:border-caramel focus:outline-none"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => void handleApplyCoupon()}
                    >
                      Apply
                    </Button>
                  </div>
                  {appliedCoupon && pricing?.appliedCouponCode && (
                    <div className="flex items-center justify-between rounded-lg bg-ivory px-3 py-1.5 text-xs">
                      <span className="font-mono font-semibold text-caramel">
                        {pricing.appliedCouponCode} applied
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleRemoveCoupon()}
                        className="text-espresso/60 hover:text-espresso cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  {couponFeedback && (
                    <p className="flex items-start gap-1.5 text-xs font-medium text-espresso">
                      {couponFeedback.type === 'success' ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-caramel" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-caramel" />
                      )}
                      <span>{couponFeedback.text}</span>
                    </p>
                  )}
                </div>

                <Divider />

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-espresso/80">
                    <span>Subtotal ({totalUnitsInBag} units)</span>
                    <span className="font-medium text-espresso">
                      {formatCurrency(pricing?.subtotal ?? 0)}
                    </span>
                  </div>

                  {(pricing?.discountAmount ?? 0) > 0 && (
                    <div className="flex justify-between font-medium text-caramel">
                      <span className="inline-flex items-center gap-1">
                        <Tag className="h-3.5 w-3.5" />
                        {pricing?.appliedCouponCode ?? pricing?.appliedOfferTitle ?? 'Discount'}
                      </span>
                      <span>− {formatCurrency(pricing?.discountAmount ?? 0)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-espresso/80">
                    <span>
                      {fulfillmentType === 'pickup' ? 'Self-Pickup' : 'Delivery Charge'}
                    </span>
                    <span className="font-medium text-espresso">
                      {fulfillmentType === 'pickup' || pricing?.freeDelivery
                        ? 'Free (₹0)'
                        : formatCurrency(pricing?.deliveryFee ?? 0)}
                    </span>
                  </div>
                </div>

                <Divider />

                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-espresso">Total Payable</span>
                  <span className="font-serif text-2xl font-semibold text-espresso">
                    {formatCurrency(pricing?.finalTotal ?? 0)}
                  </span>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-espresso/25 bg-ivory p-3 text-xs text-espresso"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                    <span>{submitError}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={
                    submitting ||
                    !settings.acceptingOrders ||
                    !settings.offlinePaymentEnabled ||
                    Boolean(capacityStatus?.isFull)
                  }
                >
                  {submitting ? 'Confirming Order...' : 'Place Pre-Order'}
                </Button>
              </Card>
            </div>
          </div>
        </form>
      </Container>
    </div>
  );
}
