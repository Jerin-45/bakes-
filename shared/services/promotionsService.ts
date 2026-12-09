import { collection, getDocs, query, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { isFirebaseConfigured, requireFirestore, requireFunctions } from '@shared/lib/firebase';

export interface PublicOffer {
  id: string;
  title: string;
  description: string;
  badgeText: string;
  offerKind: string;
  discountType: string;
  discountValue: number;
  code: string | null;
  minOrderAmount: number;
  freeDelivery: boolean;
  startsAt: string | null;
  endsAt: string | null;
  eligibleProductIds: string[];
}

export interface BackendCartPricing {
  valid: boolean;
  message: string;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  freeDelivery: boolean;
  finalTotal: number;
  appliedCouponCode: string | null;
  appliedOfferTitle: string | null;
  deliveryZoneId: string | null;
  deliveryZoneName: string | null;
}

/**
 * Queries currently active, non-expired offers from Cloud Firestore.
 */
export async function fetchPublicActiveOffers(): Promise<PublicOffer[]> {
  if (!isFirebaseConfigured) return [];
  const db = requireFirestore();
  const snap = await getDocs(query(collection(db, 'offers'), where('isActive', '==', true)));
  const now = Date.now();

  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title ?? ''),
        description: String(data.description ?? ''),
        badgeText: String(data.badgeText ?? 'Special Offer'),
        offerKind: String(data.offerKind ?? 'general'),
        discountType: String(data.discountType ?? 'perk'),
        discountValue: Number(data.discountValue ?? 0),
        code: typeof data.code === 'string' && data.code.trim() ? data.code.trim() : null,
        minOrderAmount: Number(data.minOrderAmount ?? 0),
        freeDelivery: Boolean(data.freeDelivery ?? false),
        startsAt: typeof data.startsAt === 'string' ? data.startsAt : null,
        endsAt: typeof data.endsAt === 'string' ? data.endsAt : null,
        eligibleProductIds: Array.isArray(data.eligibleProductIds)
          ? (data.eligibleProductIds as string[])
          : [],
        usedCount: Number(data.usedCount ?? 0),
        usageLimit:
          data.usageLimit !== null && data.usageLimit !== undefined
            ? Number(data.usageLimit)
            : null,
        createdAt: typeof data.createdAt === 'string' ? data.createdAt : '',
      };
    })
    .filter((offer) => {
      if (offer.startsAt && new Date(offer.startsAt).getTime() > now) return false;
      if (offer.endsAt && new Date(offer.endsAt).getTime() <= now) return false;
      if (offer.usageLimit !== null && offer.usedCount >= offer.usageLimit) return false;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((offer): PublicOffer => ({
      id: offer.id,
      title: offer.title,
      description: offer.description,
      badgeText: offer.badgeText,
      offerKind: offer.offerKind,
      discountType: offer.discountType,
      discountValue: offer.discountValue,
      code: offer.code,
      minOrderAmount: offer.minOrderAmount,
      freeDelivery: offer.freeDelivery,
      startsAt: offer.startsAt,
      endsAt: offer.endsAt,
      eligibleProductIds: offer.eligibleProductIds,
    }));
}

/**
 * Validates cart items, active offers, coupon codes, and delivery fees via Cloud Functions.
 */
export async function validateCartWithBackend(
  couponCode: string | null,
  deliveryZoneId: string | null = null,
  fulfillmentType: 'delivery' | 'pickup' = 'delivery',
  postalCode: string | null = null
): Promise<BackendCartPricing> {
  const functions = requireFunctions();
  const callable = httpsCallable<
    {
      couponCode: string | null;
      fulfillmentType: 'delivery' | 'pickup';
      postalCode: string | null;
      deliveryZoneId: string | null;
    },
    BackendCartPricing
  >(functions, 'validateAndPriceCart');

  const response = await callable({
    couponCode: couponCode ? couponCode.trim().toUpperCase() : null,
    fulfillmentType,
    postalCode: postalCode ? postalCode.trim() : null,
    deliveryZoneId,
  });

  return response.data;
}
