import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Ticket,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { Badge, Button, Card, ConfirmDialog, Input, Skeleton, Textarea } from '@shared/components/ui';
import { useCatalog } from '@/context/CatalogContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';
import { cn } from '@shared/lib/cn';
import { formatCurrency } from '@shared/lib/formatters';
import { validateNonNegativeNumber } from '@shared/lib/validation';
import {
  createAdminCoupon,
  createAdminOffer,
  deleteAdminCoupon,
  deleteAdminOffer,
  fetchAdminCoupons,
  fetchAdminOffers,
  toggleAdminCoupon,
  toggleAdminOffer,
  updateAdminCoupon,
  updateAdminOffer,
  type AdminCouponKind,
  type AdminCouponRecord,
  type AdminOfferKind,
  type AdminOfferRecord,
} from '@shared/services/adminService';

type SectionTab = 'offers' | 'coupons';
type PromoStatusFilter = 'all' | 'active' | 'scheduled' | 'expired' | 'inactive';

function getScheduleStatus(
  isActive: boolean,
  startsAt: string | null,
  endsAt: string | null,
  usedCount: number,
  usageLimit: number | null
): 'active' | 'scheduled' | 'expired' | 'inactive' {
  if (!isActive) return 'inactive';
  const now = Date.now();
  if (startsAt && new Date(startsAt).getTime() > now) return 'scheduled';
  if (endsAt && new Date(endsAt).getTime() <= now) return 'expired';
  if (usageLimit !== null && usedCount >= usageLimit) return 'expired';
  return 'active';
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): string | null {
  const trimmed = val.trim();
  if (!trimmed) return null;
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const OFFER_KIND_LABELS: Record<AdminOfferKind, string> = {
  opening: 'Opening Offer',
  festival: 'Festival Offer',
  product_discount: 'Product-Specific Discount',
  min_order: 'Minimum Order Value Offer',
  free_delivery: 'Free Delivery Offer',
  general: 'General Promotion',
};

const COUPON_KIND_LABELS: Record<AdminCouponKind, string> = {
  coupon: 'Coupon Code',
  opening: 'Opening Offer Coupon',
  festival: 'Festival Coupon',
  product_discount: 'Product-Specific Coupon',
  min_order: 'Minimum Order Coupon',
  free_delivery: 'Free Delivery Coupon',
};

interface OfferFormState {
  title: string;
  badgeText: string;
  description: string;
  code: string;
  offerKind: AdminOfferKind;
  discountType: 'percentage' | 'fixed' | 'free_delivery' | 'perk';
  discountValue: string;
  minOrderAmount: string;
  maxDiscountAmount: string;
  usageLimit: string;
  eligibleProductIds: string[];
  freeDelivery: boolean;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

interface CouponFormState {
  code: string;
  description: string;
  offerKind: AdminCouponKind;
  discountType: 'percentage' | 'fixed' | 'free_delivery';
  discountValue: string;
  minOrderAmount: string;
  maxDiscountAmount: string;
  usageLimit: string;
  eligibleProductIds: string[];
  freeDelivery: boolean;
  validFrom: string;
  validUntil: string;
  isActive: boolean;
}

function emptyOfferForm(): OfferFormState {
  return {
    title: '',
    badgeText: 'Festival Offer',
    description: '',
    code: '',
    offerKind: 'festival',
    discountType: 'percentage',
    discountValue: '15',
    minOrderAmount: '0',
    maxDiscountAmount: '',
    usageLimit: '',
    eligibleProductIds: [],
    freeDelivery: false,
    startsAt: '',
    endsAt: '',
    isActive: true,
  };
}

function emptyCouponForm(): CouponFormState {
  return {
    code: '',
    description: '',
    offerKind: 'coupon',
    discountType: 'percentage',
    discountValue: '15',
    minOrderAmount: '250',
    maxDiscountAmount: '',
    usageLimit: '',
    eligibleProductIds: [],
    freeDelivery: false,
    validFrom: '',
    validUntil: '',
    isActive: true,
  };
}

export function AdminOffersPage() {
  useDocumentTitle('Admin · Offers & Coupons');
  const { products } = useCatalog();

  const [offers, setOffers] = useState<AdminOfferRecord[]>([]);
  const [coupons, setCoupons] = useState<AdminCouponRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<SectionTab>('offers');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PromoStatusFilter>('all');

  // Offer Modal
  const [offerModalMode, setOfferModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [offerForm, setOfferForm] = useState<OfferFormState>(emptyOfferForm);

  // Coupon Modal
  const [couponModalMode, setCouponModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [couponForm, setCouponForm] = useState<CouponFormState>(emptyCouponForm);

  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Confirm Dialog
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'offer'; id: string; label: string }
    | { kind: 'coupon'; id: string; label: string }
    | null
  >(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [offerList, couponList] = await Promise.all([
        fetchAdminOffers(),
        fetchAdminCoupons(),
      ]);
      setOffers(offerList);
      setCoupons(couponList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load offers and coupons.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const productNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      map.set(p.dbId, `${p.id} · ${p.name}`);
    }
    return map;
  }, [products]);

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return offers.filter((o) => {
      const state = getScheduleStatus(
        o.isActive,
        o.startsAt,
        o.endsAt,
        o.usedCount,
        o.usageLimit
      );
      const matchesStatus = statusFilter === 'all' || state === statusFilter;
      const matchesQuery =
        q === '' ||
        o.title.toLowerCase().includes(q) ||
        o.badgeText.toLowerCase().includes(q) ||
        (o.code ?? '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [offers, searchQuery, statusFilter]);

  const filteredCoupons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return coupons.filter((c) => {
      const state = getScheduleStatus(
        c.isActive,
        c.validFrom,
        c.validUntil,
        c.usedCount,
        c.usageLimit
      );
      const matchesStatus = statusFilter === 'all' || state === statusFilter;
      const matchesQuery =
        q === '' ||
        c.code.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [coupons, searchQuery, statusFilter]);

  const openCreateOffer = () => {
    setModalError(null);
    setEditingOfferId(null);
    setOfferForm(emptyOfferForm());
    setOfferModalMode('create');
  };

  const openEditOffer = (offer: AdminOfferRecord) => {
    setModalError(null);
    setEditingOfferId(offer.id);
    setOfferForm({
      title: offer.title,
      badgeText: offer.badgeText,
      description: offer.description,
      code: offer.code ?? '',
      offerKind: offer.offerKind,
      discountType: offer.discountType,
      discountValue: String(offer.discountValue),
      minOrderAmount: String(offer.minOrderAmount),
      maxDiscountAmount:
        offer.maxDiscountAmount !== null ? String(offer.maxDiscountAmount) : '',
      usageLimit: offer.usageLimit !== null ? String(offer.usageLimit) : '',
      eligibleProductIds: [...offer.eligibleProductIds],
      freeDelivery: offer.freeDelivery,
      startsAt: toDatetimeLocalValue(offer.startsAt),
      endsAt: toDatetimeLocalValue(offer.endsAt),
      isActive: offer.isActive,
    });
    setOfferModalMode('edit');
  };

  const openCreateCoupon = () => {
    setModalError(null);
    setEditingCouponId(null);
    setCouponForm(emptyCouponForm());
    setCouponModalMode('create');
  };

  const openEditCoupon = (coupon: AdminCouponRecord) => {
    setModalError(null);
    setEditingCouponId(coupon.id);
    setCouponForm({
      code: coupon.code,
      description: coupon.description ?? '',
      offerKind: coupon.offerKind,
      discountType: coupon.discountType,
      discountValue: String(coupon.discountValue),
      minOrderAmount: String(coupon.minOrderAmount),
      maxDiscountAmount:
        coupon.maxDiscountAmount !== null ? String(coupon.maxDiscountAmount) : '',
      usageLimit: coupon.usageLimit !== null ? String(coupon.usageLimit) : '',
      eligibleProductIds: [...coupon.eligibleProductIds],
      freeDelivery: coupon.freeDelivery,
      validFrom: toDatetimeLocalValue(coupon.validFrom),
      validUntil: toDatetimeLocalValue(coupon.validUntil),
      isActive: coupon.isActive,
    });
    setCouponModalMode('edit');
  };

  const toggleProductInList = (list: string[], productDbId: string): string[] =>
    list.includes(productDbId)
      ? list.filter((id) => id !== productDbId)
      : [...list, productDbId];

  const handleSaveOffer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setModalError(null);

    if (!offerForm.title.trim() || !offerForm.badgeText.trim() || !offerForm.description.trim()) {
      setModalError('Title, badge label, and description are required.');
      return;
    }

    const valCheck = validateNonNegativeNumber(offerForm.discountValue, 'Discount value', true);
    if (valCheck.error || valCheck.value === null) {
      setModalError(valCheck.error);
      return;
    }
    if (offerForm.discountType === 'percentage' && (valCheck.value <= 0 || valCheck.value > 100)) {
      setModalError('Percentage discount must be between 1 and 100.');
      return;
    }

    const minOrderCheck = validateNonNegativeNumber(
      offerForm.minOrderAmount,
      'Minimum order amount',
      false
    );
    if (minOrderCheck.error) {
      setModalError(minOrderCheck.error);
      return;
    }

    const maxCapCheck = validateNonNegativeNumber(
      offerForm.maxDiscountAmount,
      'Max discount cap',
      false
    );
    if (maxCapCheck.error) {
      setModalError(maxCapCheck.error);
      return;
    }

    const usageLimitNum = offerForm.usageLimit.trim()
      ? Number(offerForm.usageLimit)
      : null;
    if (usageLimitNum !== null && (!Number.isInteger(usageLimitNum) || usageLimitNum <= 0)) {
      setModalError('Usage limit must be a positive whole number.');
      return;
    }

    const startsAtIso = fromDatetimeLocalValue(offerForm.startsAt);
    const endsAtIso = fromDatetimeLocalValue(offerForm.endsAt);
    if (startsAtIso && endsAtIso && new Date(endsAtIso) <= new Date(startsAtIso)) {
      setModalError('Expiry date must be after the start date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: offerForm.title,
        badgeText: offerForm.badgeText,
        description: offerForm.description,
        code: offerForm.code.trim() || null,
        offerKind: offerForm.offerKind,
        discountType: offerForm.discountType,
        discountValue: valCheck.value,
        minOrderAmount: minOrderCheck.value ?? 0,
        maxDiscountAmount: maxCapCheck.value,
        usageLimit: usageLimitNum,
        eligibleProductIds: offerForm.eligibleProductIds,
        freeDelivery: offerForm.freeDelivery || offerForm.discountType === 'free_delivery',
        startsAt: startsAtIso,
        endsAt: endsAtIso,
        isActive: offerForm.isActive,
      };

      if (offerModalMode === 'create') {
        await createAdminOffer(payload);
        showToast(`Created offer "${offerForm.title.trim()}".`);
      } else if (offerModalMode === 'edit' && editingOfferId) {
        await updateAdminOffer(editingOfferId, payload);
        showToast(`Updated offer "${offerForm.title.trim()}".`);
      }

      setOfferModalMode(null);
      await loadData();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save offer.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCoupon = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setModalError(null);

    const cleanCode = couponForm.code.trim().toUpperCase();
    if (!cleanCode || !/^[A-Z0-9_-]{3,24}$/.test(cleanCode)) {
      setModalError('Coupon code must be 3–24 alphanumeric characters (hyphens/underscores allowed).');
      return;
    }

    const valCheck = validateNonNegativeNumber(couponForm.discountValue, 'Discount value', true);
    if (valCheck.error || valCheck.value === null) {
      setModalError(valCheck.error);
      return;
    }
    if (couponForm.discountType === 'percentage' && (valCheck.value <= 0 || valCheck.value > 100)) {
      setModalError('Percentage discount must be between 1 and 100.');
      return;
    }
    if (couponForm.discountType === 'fixed' && valCheck.value <= 0) {
      setModalError('Fixed discount amount must be greater than 0.');
      return;
    }

    const minOrderCheck = validateNonNegativeNumber(
      couponForm.minOrderAmount,
      'Minimum order amount',
      false
    );
    if (minOrderCheck.error) {
      setModalError(minOrderCheck.error);
      return;
    }

    const maxCapCheck = validateNonNegativeNumber(
      couponForm.maxDiscountAmount,
      'Max discount cap',
      false
    );
    if (maxCapCheck.error) {
      setModalError(maxCapCheck.error);
      return;
    }

    const usageLimitNum = couponForm.usageLimit.trim()
      ? Number(couponForm.usageLimit)
      : null;
    if (usageLimitNum !== null && (!Number.isInteger(usageLimitNum) || usageLimitNum <= 0)) {
      setModalError('Usage limit must be a positive whole number.');
      return;
    }

    const validFromIso = fromDatetimeLocalValue(couponForm.validFrom);
    const validUntilIso = fromDatetimeLocalValue(couponForm.validUntil);
    if (validFromIso && validUntilIso && new Date(validUntilIso) <= new Date(validFromIso)) {
      setModalError('Expiry date must be after the start date.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        code: cleanCode,
        description: couponForm.description.trim() || null,
        offerKind: couponForm.offerKind,
        discountType: couponForm.discountType,
        discountValue: valCheck.value,
        minOrderAmount: minOrderCheck.value ?? 0,
        maxDiscountAmount: maxCapCheck.value,
        usageLimit: usageLimitNum,
        eligibleProductIds: couponForm.eligibleProductIds,
        freeDelivery: couponForm.freeDelivery || couponForm.discountType === 'free_delivery',
        validFrom: validFromIso,
        validUntil: validUntilIso,
        isActive: couponForm.isActive,
      };

      if (couponModalMode === 'create') {
        await createAdminCoupon(payload);
        showToast(`Created coupon "${cleanCode}".`);
      } else if (couponModalMode === 'edit' && editingCouponId) {
        await updateAdminCoupon(editingCouponId, payload);
        showToast(`Updated coupon "${cleanCode}".`);
      }

      setCouponModalMode(null);
      await loadData();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      if (deleteTarget.kind === 'offer') {
        await deleteAdminOffer(deleteTarget.id);
        showToast(`Deleted offer "${deleteTarget.label}".`);
      } else {
        await deleteAdminCoupon(deleteTarget.id);
        showToast(`Deleted coupon "${deleteTarget.label}".`);
      }
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Promotions &amp; Backend Pricing Rules
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">
            Offers &amp; Coupons
          </h2>
          <p className="mt-1 text-xs text-espresso/75">
            Create opening, festival, product-specific, min-order, and free-delivery promotions.
            Expired offers automatically hide from the customer storefront.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {activeTab === 'offers' ? (
            <Button type="button" variant="primary" size="sm" onClick={openCreateOffer}>
              <Plus className="h-4 w-4" />
              New Offer
            </Button>
          ) : (
            <Button type="button" variant="primary" size="sm" onClick={openCreateCoupon}>
              <Plus className="h-4 w-4" />
              New Coupon
            </Button>
          )}
        </div>
      </div>

      {toast && (
        <Card surface="linen" className="flex items-center justify-between gap-3 p-4 text-xs text-espresso">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-caramel" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-espresso/60 hover:text-espresso cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </Card>
      )}

      {error && (
        <Card surface="linen" className="flex items-start gap-2.5 p-4 text-xs text-espresso">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
          <span>{error}</span>
        </Card>
      )}

      {/* Tabs + Search + Status Filter */}
      <Card surface="linen" className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('offers')}
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition cursor-pointer',
                activeTab === 'offers'
                  ? 'bg-caramel text-ink-button'
                  : 'border border-espresso/15 bg-ivory text-ink-button'
              )}
            >
              <Tag className="h-3.5 w-3.5" />
              Storefront Offers ({offers.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('coupons')}
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition cursor-pointer',
                activeTab === 'coupons'
                  ? 'bg-caramel text-ink-button'
                  : 'border border-espresso/15 bg-ivory text-ink-button'
              )}
            >
              <Ticket className="h-3.5 w-3.5" />
              Coupon Codes ({coupons.length})
            </button>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-espresso/55" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-full rounded-xl border border-espresso/20 bg-ivory py-2 pr-4 pl-10 text-xs text-espresso focus:border-caramel focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-espresso/10 pt-3">
          {(['all', 'active', 'scheduled', 'expired', 'inactive'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={cn(
                'rounded-full px-3.5 py-1 text-xs font-medium capitalize transition cursor-pointer',
                statusFilter === status
                  ? 'bg-espresso text-ivory'
                  : 'border border-espresso/15 bg-ivory text-espresso hover:bg-ivory/80'
              )}
            >
              {status}
            </button>
          ))}
        </div>
      </Card>

      {/* Main List */}
      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : activeTab === 'offers' ? (
        filteredOffers.length === 0 ? (
          <Card surface="linen" className="p-10 text-center text-sm text-espresso/75">
            No offers match this filter. Click &ldquo;New Offer&rdquo; to create one.
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {filteredOffers.map((offer) => {
              const scheduleState = getScheduleStatus(
                offer.isActive,
                offer.startsAt,
                offer.endsAt,
                offer.usedCount,
                offer.usageLimit
              );
              return (
                <Card key={offer.id} surface="linen" className="flex flex-col justify-between space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={scheduleState === 'active' ? 'caramel' : 'ivory'}>
                          {scheduleState}
                        </Badge>
                        <Badge tone="ivory">{OFFER_KIND_LABELS[offer.offerKind]}</Badge>
                        {offer.freeDelivery && (
                          <Badge tone="caramel">
                            <Truck className="h-3 w-3" />
                            Free Delivery
                          </Badge>
                        )}
                      </div>
                      {offer.code && (
                        <span className="rounded-md border border-espresso/15 bg-ivory px-2.5 py-0.5 font-mono text-xs font-semibold text-espresso">
                          {offer.code}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="font-serif text-xl font-semibold text-espresso">
                        {offer.title}
                      </h3>
                      <p className="text-xs font-medium text-caramel">{offer.badgeText}</p>
                    </div>

                    <p className="text-xs leading-relaxed text-espresso/80">{offer.description}</p>

                    <div className="grid gap-2 rounded-xl border border-espresso/10 bg-ivory p-3 text-xs text-espresso/80 sm:grid-cols-2">
                      <div>
                        <span className="font-semibold text-espresso">Discount: </span>
                        {offer.discountType === 'percentage'
                          ? `${offer.discountValue}% off`
                          : offer.discountType === 'fixed'
                            ? `${formatCurrency(offer.discountValue)} off`
                            : offer.discountType === 'free_delivery'
                              ? 'Free Delivery'
                              : 'Complimentary Perk'}
                        {offer.maxDiscountAmount !== null &&
                          ` (Cap ${formatCurrency(offer.maxDiscountAmount)})`}
                      </div>
                      <div>
                        <span className="font-semibold text-espresso">Min Order: </span>
                        {offer.minOrderAmount > 0 ? formatCurrency(offer.minOrderAmount) : 'None'}
                      </div>
                      <div>
                        <span className="font-semibold text-espresso">Usage: </span>
                        {offer.usedCount}
                        {offer.usageLimit !== null ? ` / ${offer.usageLimit}` : ' (Unlimited)'}
                      </div>
                      <div>
                        <span className="font-semibold text-espresso">Eligible: </span>
                        {offer.eligibleProductIds.length > 0
                          ? `${offer.eligibleProductIds.length} product(s)`
                          : 'All active products'}
                      </div>
                      {(offer.startsAt || offer.endsAt) && (
                        <div className="flex items-center gap-1.5 sm:col-span-2">
                          <Calendar className="h-3.5 w-3.5 text-caramel" />
                          <span>
                            {offer.startsAt
                              ? `From ${new Date(offer.startsAt).toLocaleDateString('en-IN')}`
                              : 'Immediate'}{' '}
                            ·{' '}
                            {offer.endsAt
                              ? `Expires ${new Date(offer.endsAt).toLocaleDateString('en-IN')}`
                              : 'No expiry'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-espresso/10 pt-3">
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => openEditOffer(offer)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          void toggleAdminOffer(offer.id, !offer.isActive).then(loadData)
                        }
                      >
                        {offer.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete offer ${offer.title}`}
                      onClick={() =>
                        setDeleteTarget({ kind: 'offer', id: offer.id, label: offer.title })
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-espresso/15 bg-ivory text-espresso/70 hover:bg-espresso hover:text-ivory cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : filteredCoupons.length === 0 ? (
        <Card surface="linen" className="p-10 text-center text-sm text-espresso/75">
          No coupon codes match this filter. Click &ldquo;New Coupon&rdquo; to create one.
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredCoupons.map((coupon) => {
            const scheduleState = getScheduleStatus(
              coupon.isActive,
              coupon.validFrom,
              coupon.validUntil,
              coupon.usedCount,
              coupon.usageLimit
            );
            return (
              <Card key={coupon.id} surface="linen" className="flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-espresso px-3 py-1 font-mono text-sm font-semibold text-ivory">
                        {coupon.code}
                      </span>
                      <Badge tone={scheduleState === 'active' ? 'caramel' : 'ivory'}>
                        {scheduleState}
                      </Badge>
                      <Badge tone="ivory">{COUPON_KIND_LABELS[coupon.offerKind]}</Badge>
                    </div>
                    {coupon.freeDelivery && (
                      <Badge tone="caramel">
                        <Truck className="h-3 w-3" />
                        Free Delivery
                      </Badge>
                    )}
                  </div>

                  {coupon.description && (
                    <p className="text-xs text-espresso/80">{coupon.description}</p>
                  )}

                  <div className="grid gap-2 rounded-xl border border-espresso/10 bg-ivory p-3 text-xs text-espresso/80 sm:grid-cols-2">
                    <div>
                      <span className="font-semibold text-espresso">Value: </span>
                      {coupon.discountType === 'percentage'
                        ? `${coupon.discountValue}% off`
                        : coupon.discountType === 'fixed'
                          ? `${formatCurrency(coupon.discountValue)} off`
                          : 'Free Delivery'}
                      {coupon.maxDiscountAmount !== null &&
                        ` (Cap ${formatCurrency(coupon.maxDiscountAmount)})`}
                    </div>
                    <div>
                      <span className="font-semibold text-espresso">Min Order: </span>
                      {formatCurrency(coupon.minOrderAmount)}
                    </div>
                    <div>
                      <span className="font-semibold text-espresso">Usage: </span>
                      {coupon.usedCount}
                      {coupon.usageLimit !== null ? ` / ${coupon.usageLimit}` : ' (Unlimited)'}
                    </div>
                    <div>
                      <span className="font-semibold text-espresso">Eligible: </span>
                      {coupon.eligibleProductIds.length > 0
                        ? coupon.eligibleProductIds
                            .map((id) => productNameMap.get(id) ?? 'Product')
                            .slice(0, 2)
                            .join(', ')
                        : 'All active products'}
                    </div>
                    {(coupon.validFrom || coupon.validUntil) && (
                      <div className="flex items-center gap-1.5 sm:col-span-2">
                        <Calendar className="h-3.5 w-3.5 text-caramel" />
                        <span>
                          {coupon.validFrom
                            ? `From ${new Date(coupon.validFrom).toLocaleDateString('en-IN')}`
                            : 'Immediate'}{' '}
                          ·{' '}
                          {coupon.validUntil
                            ? `Expires ${new Date(coupon.validUntil).toLocaleDateString('en-IN')}`
                            : 'No expiry'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-espresso/10 pt-3">
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => openEditCoupon(coupon)}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        void toggleAdminCoupon(coupon.id, !coupon.isActive).then(loadData)
                      }
                    >
                      {coupon.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete coupon ${coupon.code}`}
                    onClick={() =>
                      setDeleteTarget({ kind: 'coupon', id: coupon.id, label: coupon.code })
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-espresso/15 bg-ivory text-espresso/70 hover:bg-espresso hover:text-ivory cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Offer Create/Edit Modal */}
      {offerModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/55 p-4 backdrop-blur-xs"
        >
          <Card
            surface="ivory"
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-espresso/12 pb-3">
              <h3 className="font-serif text-2xl font-semibold text-espresso">
                {offerModalMode === 'create' ? 'Create Storefront Offer' : 'Edit Offer'}
              </h3>
              <button
                type="button"
                onClick={() => setOfferModalMode(null)}
                aria-label="Close offer modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-espresso/15 text-espresso hover:bg-linen cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-espresso/25 bg-linen p-3 text-xs text-espresso">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveOffer(e)} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Offer Title"
                  placeholder="Diwali Fudge Celebration"
                  value={offerForm.title}
                  onChange={(e) => setOfferForm({ ...offerForm, title: e.target.value })}
                  required
                />
                <Input
                  label="Badge Label"
                  placeholder="Festival Offer · 20% Off"
                  value={offerForm.badgeText}
                  onChange={(e) => setOfferForm({ ...offerForm, badgeText: e.target.value })}
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-espresso">Offer Type</label>
                  <select
                    value={offerForm.offerKind}
                    onChange={(e) =>
                      setOfferForm({ ...offerForm, offerKind: e.target.value as AdminOfferKind })
                    }
                    className="w-full rounded-xl border border-espresso/20 bg-ivory px-3 py-2.5 text-sm text-espresso"
                  >
                    {Object.entries(OFFER_KIND_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-espresso">Discount Mode</label>
                  <select
                    value={offerForm.discountType}
                    onChange={(e) =>
                      setOfferForm({
                        ...offerForm,
                        discountType: e.target.value as OfferFormState['discountType'],
                      })
                    }
                    className="w-full rounded-xl border border-espresso/20 bg-ivory px-3 py-2.5 text-sm text-espresso"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                    <option value="free_delivery">Free Delivery</option>
                    <option value="perk">Gift / Perk</option>
                  </select>
                </div>

                <Input
                  label="Discount Value"
                  type="number"
                  min={0}
                  value={offerForm.discountValue}
                  onChange={(e) => setOfferForm({ ...offerForm, discountValue: e.target.value })}
                />
              </div>

              <Textarea
                label="Customer-Facing Description"
                rows={2}
                value={offerForm.description}
                onChange={(e) => setOfferForm({ ...offerForm, description: e.target.value })}
                required
              />

              <div className="grid gap-4 sm:grid-cols-4">
                <Input
                  label="Promo Code (Optional)"
                  placeholder="DIWALI20"
                  value={offerForm.code}
                  onChange={(e) => setOfferForm({ ...offerForm, code: e.target.value })}
                />
                <Input
                  label="Min Order (₹)"
                  type="number"
                  min={0}
                  value={offerForm.minOrderAmount}
                  onChange={(e) => setOfferForm({ ...offerForm, minOrderAmount: e.target.value })}
                />
                <Input
                  label="Max Discount Cap (₹)"
                  type="number"
                  min={0}
                  placeholder="None"
                  value={offerForm.maxDiscountAmount}
                  onChange={(e) =>
                    setOfferForm({ ...offerForm, maxDiscountAmount: e.target.value })
                  }
                />
                <Input
                  label="Usage Limit"
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={offerForm.usageLimit}
                  onChange={(e) => setOfferForm({ ...offerForm, usageLimit: e.target.value })}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Start Date & Time"
                  type="datetime-local"
                  value={offerForm.startsAt}
                  onChange={(e) => setOfferForm({ ...offerForm, startsAt: e.target.value })}
                />
                <Input
                  label="Expiry Date & Time"
                  type="datetime-local"
                  value={offerForm.endsAt}
                  onChange={(e) => setOfferForm({ ...offerForm, endsAt: e.target.value })}
                />
              </div>

              {/* Eligible Products Picker */}
              <div className="space-y-2 rounded-2xl border border-espresso/12 bg-linen/60 p-4">
                <p className="text-xs font-semibold text-espresso">
                  Eligible Products (leave all unchecked to apply storewide)
                </p>
                <div className="grid max-h-36 gap-2 overflow-y-auto sm:grid-cols-2">
                  {products.map((p) => (
                    <label
                      key={p.dbId}
                      className="flex items-center gap-2 rounded-lg bg-ivory px-2.5 py-1.5 text-xs text-espresso cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={offerForm.eligibleProductIds.includes(p.dbId)}
                        onChange={() =>
                          setOfferForm({
                            ...offerForm,
                            eligibleProductIds: toggleProductInList(
                              offerForm.eligibleProductIds,
                              p.dbId
                            ),
                          })
                        }
                        className="h-3.5 w-3.5 accent-caramel"
                      />
                      <span className="truncate">
                        {p.id} · {p.name}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-6 text-xs font-medium text-espresso">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={offerForm.freeDelivery}
                    onChange={(e) => setOfferForm({ ...offerForm, freeDelivery: e.target.checked })}
                    className="h-4 w-4 accent-caramel"
                  />
                  Includes Free Delivery
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={offerForm.isActive}
                    onChange={(e) => setOfferForm({ ...offerForm, isActive: e.target.checked })}
                    className="h-4 w-4 accent-caramel"
                  />
                  Active
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-espresso/12 pt-4">
                <Button type="button" variant="outline" size="md" onClick={() => setOfferModalMode(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md" disabled={saving}>
                  {saving ? 'Saving...' : offerModalMode === 'create' ? 'Create Offer' : 'Save Offer'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Coupon Create/Edit Modal */}
      {couponModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/55 p-4 backdrop-blur-xs"
        >
          <Card
            surface="ivory"
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6 sm:p-8 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-espresso/12 pb-3">
              <h3 className="font-serif text-2xl font-semibold text-espresso">
                {couponModalMode === 'create' ? 'Create Coupon Code' : 'Edit Coupon Code'}
              </h3>
              <button
                type="button"
                onClick={() => setCouponModalMode(null)}
                aria-label="Close coupon modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-espresso/15 text-espresso hover:bg-linen cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-espresso/25 bg-linen p-3 text-xs text-espresso">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSaveCoupon(e)} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Coupon Code"
                  placeholder="SWEETFIX15"
                  value={couponForm.code}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })
                  }
                  required
                />
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-espresso">Coupon Category</label>
                  <select
                    value={couponForm.offerKind}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, offerKind: e.target.value as AdminCouponKind })
                    }
                    className="w-full rounded-xl border border-espresso/20 bg-ivory px-3 py-2.5 text-sm text-espresso"
                  >
                    {Object.entries(COUPON_KIND_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <Textarea
                label="Description (Optional)"
                rows={2}
                placeholder="15% off on orders above ₹250"
                value={couponForm.description}
                onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
              />

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-espresso">Discount Type</label>
                  <select
                    value={couponForm.discountType}
                    onChange={(e) =>
                      setCouponForm({
                        ...couponForm,
                        discountType: e.target.value as CouponFormState['discountType'],
                      })
                    }
                    className="w-full rounded-xl border border-espresso/20 bg-ivory px-3 py-2.5 text-sm text-espresso"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                    <option value="free_delivery">Free Delivery</option>
                  </select>
                </div>
                <Input
                  label="Discount Value"
                  type="number"
                  min={0}
                  value={couponForm.discountValue}
                  onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                  required
                />
                <Input
                  label="Min Order (₹)"
                  type="number"
                  min={0}
                  value={couponForm.minOrderAmount}
                  onChange={(e) => setCouponForm({ ...couponForm, minOrderAmount: e.target.value })}
                />
                <Input
                  label="Max Cap (₹)"
                  type="number"
                  min={0}
                  placeholder="None"
                  value={couponForm.maxDiscountAmount}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, maxDiscountAmount: e.target.value })
                  }
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Valid From"
                  type="datetime-local"
                  value={couponForm.validFrom}
                  onChange={(e) => setCouponForm({ ...couponForm, validFrom: e.target.value })}
                />
                <Input
                  label="Valid Until (Expiry)"
                  type="datetime-local"
                  value={couponForm.validUntil}
                  onChange={(e) => setCouponForm({ ...couponForm, validUntil: e.target.value })}
                />
                <Input
                  label="Usage Limit"
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={couponForm.usageLimit}
                  onChange={(e) => setCouponForm({ ...couponForm, usageLimit: e.target.value })}
                />
              </div>

              {/* Eligible Products Picker */}
              <div className="space-y-2 rounded-2xl border border-espresso/12 bg-linen/60 p-4">
                <p className="text-xs font-semibold text-espresso">
                  Eligible Products (leave all unchecked for all products)
                </p>
                <div className="grid max-h-36 gap-2 overflow-y-auto sm:grid-cols-2">
                  {products.map((p) => (
                    <label
                      key={p.dbId}
                      className="flex items-center gap-2 rounded-lg bg-ivory px-2.5 py-1.5 text-xs text-espresso cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={couponForm.eligibleProductIds.includes(p.dbId)}
                        onChange={() =>
                          setCouponForm({
                            ...couponForm,
                            eligibleProductIds: toggleProductInList(
                              couponForm.eligibleProductIds,
                              p.dbId
                            ),
                          })
                        }
                        className="h-3.5 w-3.5 accent-caramel"
                      />
                      <span className="truncate">
                        {p.id} · {p.name}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-6 text-xs font-medium text-espresso">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={couponForm.freeDelivery}
                    onChange={(e) =>
                      setCouponForm({ ...couponForm, freeDelivery: e.target.checked })
                    }
                    className="h-4 w-4 accent-caramel"
                  />
                  Includes Free Delivery
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={couponForm.isActive}
                    onChange={(e) => setCouponForm({ ...couponForm, isActive: e.target.checked })}
                    className="h-4 w-4 accent-caramel"
                  />
                  Active
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-espresso/12 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setCouponModalMode(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="md" disabled={saving}>
                  {saving ? 'Saving...' : couponModalMode === 'create' ? 'Create Coupon' : 'Save Coupon'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.kind === 'offer' ? 'Offer' : 'Coupon'} "${deleteTarget?.label ?? ''}"?`}
        description="This action permanently deletes the promotion from Cloud Firestore. Existing completed orders retain their recorded discount snapshots."
        confirmLabel="Delete"
        busy={deleteBusy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
