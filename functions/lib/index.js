"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminUpdateOrderStatus = exports.createOrderAtomic = exports.getDailyCapacityStatus = exports.validateAndPriceCart = void 0;
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
(0, app_1.initializeApp)();
const db = (0, firestore_1.getFirestore)();
const REGION = 'asia-south1';
const VALID_STATUSES = [
    'order_placed',
    'confirmed',
    'baking_in_progress',
    'packed',
    'out_for_delivery',
    'delivered',
    'cancelled',
];
function addDaysUtcDate(days) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}
function parseIsoOrTimestampMillis(val) {
    if (!val)
        return null;
    if (val instanceof firestore_1.Timestamp)
        return val.toMillis();
    if (typeof val === 'string') {
        const t = Date.parse(val);
        return Number.isNaN(t) ? null : t;
    }
    return null;
}
async function assertAdmin(uid, tokenRole) {
    if (!uid) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication required.');
    }
    if (tokenRole === 'admin')
        return;
    const adminDoc = await db.collection('admins').doc(uid).get();
    const data = adminDoc.data();
    if (!adminDoc.exists || data?.role !== 'admin' || data?.active !== true) {
        throw new https_1.HttpsError('permission-denied', 'Only active authorised administrators may perform this operation.');
    }
}
async function computeAuthoritativePricing(params) {
    const cartSnap = await db.collection('users').doc(params.uid).collection('cartItems').get();
    if (cartSnap.empty) {
        return {
            valid: false,
            message: 'Your cart is empty.',
            subtotal: 0,
            discountAmount: 0,
            deliveryFee: 0,
            freeDelivery: false,
            finalTotal: 0,
            appliedCouponCode: null,
            appliedOfferTitle: null,
            deliveryZoneId: null,
            deliveryZoneName: null,
            couponDocId: null,
            lineItems: [],
        };
    }
    const lineItems = [];
    let subtotal = 0;
    for (const cartDoc of cartSnap.docs) {
        const qty = Number(cartDoc.data().quantity ?? 0);
        if (!Number.isInteger(qty) || qty <= 0)
            continue;
        const prodDoc = await db.collection('products').doc(cartDoc.id).get();
        if (!prodDoc.exists)
            continue;
        const p = prodDoc.data();
        if (!p.isActive || p.isArchived || !p.isAvailable) {
            return {
                valid: false,
                message: `Product "${p.name}" is currently unavailable.`,
                subtotal: 0,
                discountAmount: 0,
                deliveryFee: 0,
                freeDelivery: false,
                finalTotal: 0,
                appliedCouponCode: null,
                appliedOfferTitle: null,
                deliveryZoneId: null,
                deliveryZoneName: null,
                couponDocId: null,
                lineItems: [],
            };
        }
        const unitPrice = Number(p.offerPrice ?? 0);
        const lineTotal = Math.round(unitPrice * qty * 100) / 100;
        subtotal += lineTotal;
        lineItems.push({
            productId: prodDoc.id,
            productName: String(p.name),
            unitPrice,
            quantity: qty,
            lineTotal,
        });
    }
    if (subtotal <= 0 || lineItems.length === 0) {
        return {
            valid: false,
            message: 'Your cart is empty or contains unavailable items.',
            subtotal: 0,
            discountAmount: 0,
            deliveryFee: 0,
            freeDelivery: false,
            finalTotal: 0,
            appliedCouponCode: null,
            appliedOfferTitle: null,
            deliveryZoneId: null,
            deliveryZoneName: null,
            couponDocId: null,
            lineItems: [],
        };
    }
    // Delivery fee resolution
    let deliveryFee = 0;
    let freeDelivery = params.fulfillmentType === 'pickup';
    let deliveryZoneId = null;
    let deliveryZoneName = null;
    if (params.fulfillmentType === 'delivery') {
        const zonesSnap = await db.collection('deliveryZones').where('isActive', '==', true).get();
        const activeZones = zonesSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const cleanPin = (params.postalCode ?? '').trim();
        let matched = params.deliveryZoneId
            ? activeZones.find((z) => z.id === params.deliveryZoneId)
            : undefined;
        if (!matched && cleanPin) {
            matched =
                activeZones.find((z) => (z.postalCodes ?? []).includes(cleanPin)) ??
                    activeZones.find((z) => (z.postalCodes ?? []).length === 0);
        }
        else if (!matched) {
            matched = [...activeZones].sort((a, b) => Number(a.deliveryFee ?? 0) - Number(b.deliveryFee ?? 0))[0];
        }
        if (matched) {
            deliveryZoneId = matched.id;
            deliveryZoneName = matched.name;
            deliveryFee = Number(matched.deliveryFee ?? 0);
        }
    }
    // Automatic active offers (without coupon code)
    const nowMs = Date.now();
    const offersSnap = await db.collection('offers').where('isActive', '==', true).get();
    let autoDiscount = 0;
    let appliedOfferTitle = null;
    for (const offerDoc of offersSnap.docs) {
        const o = offerDoc.data();
        if (o.code && String(o.code).trim() !== '')
            continue;
        const startsMs = parseIsoOrTimestampMillis(o.startsAt);
        const endsMs = parseIsoOrTimestampMillis(o.endsAt);
        if (startsMs !== null && startsMs > nowMs)
            continue;
        if (endsMs !== null && endsMs <= nowMs)
            continue;
        if (o.usageLimit != null && Number(o.usedCount ?? 0) >= Number(o.usageLimit))
            continue;
        if (subtotal < Number(o.minOrderAmount ?? 0))
            continue;
        const eligibleIds = Array.isArray(o.eligibleProductIds)
            ? o.eligibleProductIds
            : [];
        const eligibleSubtotal = eligibleIds.length === 0
            ? subtotal
            : lineItems
                .filter((li) => eligibleIds.includes(li.productId))
                .reduce((s, li) => s + li.lineTotal, 0);
        if (eligibleSubtotal <= 0)
            continue;
        if (o.freeDelivery || o.discountType === 'free_delivery') {
            freeDelivery = true;
        }
        let candidate = 0;
        const dVal = Number(o.discountValue ?? 0);
        if (o.discountType === 'percentage' && dVal > 0) {
            candidate = Math.round(eligibleSubtotal * (Math.min(dVal, 100) / 100) * 100) / 100;
            if (o.maxDiscountAmount != null) {
                candidate = Math.min(candidate, Number(o.maxDiscountAmount));
            }
        }
        else if (o.discountType === 'fixed' && dVal > 0) {
            candidate = Math.min(dVal, eligibleSubtotal);
        }
        if (candidate > autoDiscount) {
            autoDiscount = candidate;
            appliedOfferTitle = String(o.title ?? '');
        }
        else if (!appliedOfferTitle && (o.freeDelivery || o.discountType === 'free_delivery')) {
            appliedOfferTitle = String(o.title ?? '');
        }
    }
    // Coupon validation
    const cleanCode = (params.couponCode ?? '').trim().toUpperCase();
    let couponDiscount = 0;
    let appliedCouponCode = null;
    let couponDocId = null;
    if (cleanCode) {
        const couponSnap = await db
            .collection('coupons')
            .where('code', '==', cleanCode)
            .limit(1)
            .get();
        if (couponSnap.empty) {
            return {
                valid: false,
                message: 'Invalid coupon code.',
                subtotal,
                discountAmount: autoDiscount,
                deliveryFee: freeDelivery ? 0 : deliveryFee,
                freeDelivery,
                finalTotal: Math.max(0, subtotal - autoDiscount) + (freeDelivery ? 0 : deliveryFee),
                appliedCouponCode: null,
                appliedOfferTitle,
                deliveryZoneId,
                deliveryZoneName,
                couponDocId: null,
                lineItems,
            };
        }
        const couponDoc = couponSnap.docs[0];
        const c = couponDoc.data();
        if (!c.isActive) {
            return {
                valid: false,
                message: 'This coupon is currently inactive.',
                subtotal,
                discountAmount: autoDiscount,
                deliveryFee: freeDelivery ? 0 : deliveryFee,
                freeDelivery,
                finalTotal: Math.max(0, subtotal - autoDiscount) + (freeDelivery ? 0 : deliveryFee),
                appliedCouponCode: null,
                appliedOfferTitle,
                deliveryZoneId,
                deliveryZoneName,
                couponDocId: null,
                lineItems,
            };
        }
        const validFromMs = parseIsoOrTimestampMillis(c.validFrom);
        const validUntilMs = parseIsoOrTimestampMillis(c.validUntil);
        if (validFromMs !== null && validFromMs > nowMs) {
            return {
                valid: false,
                message: 'This coupon is not active yet.',
                subtotal,
                discountAmount: autoDiscount,
                deliveryFee: freeDelivery ? 0 : deliveryFee,
                freeDelivery,
                finalTotal: Math.max(0, subtotal - autoDiscount) + (freeDelivery ? 0 : deliveryFee),
                appliedCouponCode: null,
                appliedOfferTitle,
                deliveryZoneId,
                deliveryZoneName,
                couponDocId: null,
                lineItems,
            };
        }
        if (validUntilMs !== null && validUntilMs <= nowMs) {
            return {
                valid: false,
                message: 'This coupon has expired.',
                subtotal,
                discountAmount: autoDiscount,
                deliveryFee: freeDelivery ? 0 : deliveryFee,
                freeDelivery,
                finalTotal: Math.max(0, subtotal - autoDiscount) + (freeDelivery ? 0 : deliveryFee),
                appliedCouponCode: null,
                appliedOfferTitle,
                deliveryZoneId,
                deliveryZoneName,
                couponDocId: null,
                lineItems,
            };
        }
        if (c.usageLimit != null && Number(c.usedCount ?? 0) >= Number(c.usageLimit)) {
            return {
                valid: false,
                message: 'This coupon has reached its usage limit.',
                subtotal,
                discountAmount: autoDiscount,
                deliveryFee: freeDelivery ? 0 : deliveryFee,
                freeDelivery,
                finalTotal: Math.max(0, subtotal - autoDiscount) + (freeDelivery ? 0 : deliveryFee),
                appliedCouponCode: null,
                appliedOfferTitle,
                deliveryZoneId,
                deliveryZoneName,
                couponDocId: null,
                lineItems,
            };
        }
        const minOrder = Number(c.minOrderAmount ?? 0);
        if (subtotal < minOrder) {
            return {
                valid: false,
                message: `Minimum order of ₹${Math.round(minOrder)} required for coupon ${cleanCode}.`,
                subtotal,
                discountAmount: autoDiscount,
                deliveryFee: freeDelivery ? 0 : deliveryFee,
                freeDelivery,
                finalTotal: Math.max(0, subtotal - autoDiscount) + (freeDelivery ? 0 : deliveryFee),
                appliedCouponCode: null,
                appliedOfferTitle,
                deliveryZoneId,
                deliveryZoneName,
                couponDocId: null,
                lineItems,
            };
        }
        const eligibleIds = Array.isArray(c.eligibleProductIds)
            ? c.eligibleProductIds
            : [];
        const eligibleSubtotal = eligibleIds.length === 0
            ? subtotal
            : lineItems
                .filter((li) => eligibleIds.includes(li.productId))
                .reduce((s, li) => s + li.lineTotal, 0);
        if (eligibleSubtotal <= 0) {
            return {
                valid: false,
                message: 'None of the items in your bag are eligible for this coupon.',
                subtotal,
                discountAmount: autoDiscount,
                deliveryFee: freeDelivery ? 0 : deliveryFee,
                freeDelivery,
                finalTotal: Math.max(0, subtotal - autoDiscount) + (freeDelivery ? 0 : deliveryFee),
                appliedCouponCode: null,
                appliedOfferTitle,
                deliveryZoneId,
                deliveryZoneName,
                couponDocId: null,
                lineItems,
            };
        }
        if (c.freeDelivery || c.discountType === 'free_delivery') {
            freeDelivery = true;
        }
        const cVal = Number(c.discountValue ?? 0);
        if (c.discountType === 'percentage' && cVal > 0) {
            couponDiscount = Math.round(eligibleSubtotal * (Math.min(cVal, 100) / 100) * 100) / 100;
            if (c.maxDiscountAmount != null) {
                couponDiscount = Math.min(couponDiscount, Number(c.maxDiscountAmount));
            }
        }
        else if (c.discountType === 'fixed' && cVal > 0) {
            couponDiscount = Math.min(cVal, eligibleSubtotal);
        }
        appliedCouponCode = cleanCode;
        couponDocId = couponDoc.id;
    }
    const effectiveDeliveryFee = freeDelivery ? 0 : deliveryFee;
    const discountAmount = Math.min(subtotal, Math.max(autoDiscount, couponDiscount));
    const finalTotal = Math.max(0, subtotal - discountAmount) + effectiveDeliveryFee;
    return {
        valid: true,
        message: appliedCouponCode
            ? `Coupon ${appliedCouponCode} applied!`
            : appliedOfferTitle
                ? `Active offer applied: ${appliedOfferTitle}`
                : 'Pricing verified.',
        subtotal,
        discountAmount,
        deliveryFee: effectiveDeliveryFee,
        freeDelivery,
        finalTotal,
        appliedCouponCode,
        appliedOfferTitle,
        deliveryZoneId,
        deliveryZoneName,
        couponDocId,
        lineItems,
    };
}
exports.validateAndPriceCart = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
        return { valid: false, message: 'Please sign in to validate cart pricing and coupons.' };
    }
    const data = (request.data ?? {});
    return computeAuthoritativePricing({
        uid,
        couponCode: data.couponCode,
        deliveryZoneId: data.deliveryZoneId,
        fulfillmentType: data.fulfillmentType === 'pickup' ? 'pickup' : 'delivery',
        postalCode: data.postalCode,
    });
});
exports.getDailyCapacityStatus = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const dateStr = String(request.data?.date ?? '').trim();
    if (!dateStr) {
        throw new https_1.HttpsError('invalid-argument', 'Date is required.');
    }
    const settingsDoc = await db.collection('storeSettings').doc('main').get();
    const capacity = Number(settingsDoc.data()?.dailyBakingCapacity ?? 30);
    const ordersSnap = await db
        .collection('orders')
        .where('preferredDeliveryDate', '==', dateStr)
        .get();
    let bookedUnits = 0;
    for (const doc of ordersSnap.docs) {
        const order = doc.data();
        if (order.status === 'cancelled')
            continue;
        const items = Array.isArray(order.items) ? order.items : [];
        bookedUnits += items.reduce((s, it) => s + Number(it.quantity ?? 0), 0);
    }
    return {
        date: dateStr,
        capacity,
        bookedUnits,
        remainingUnits: Math.max(0, capacity - bookedUnits),
        isFull: bookedUnits >= capacity,
    };
});
exports.createOrderAtomic = (0, https_1.onCall)({ region: REGION }, async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
        throw new https_1.HttpsError('unauthenticated', 'Authentication required to place an order.');
    }
    const input = (request.data ?? {});
    if (!input.idempotencyKey) {
        throw new https_1.HttpsError('invalid-argument', 'Missing order idempotency key.');
    }
    // Idempotency check
    const existingSnap = await db
        .collection('orders')
        .where('userId', '==', uid)
        .where('idempotencyKey', '==', input.idempotencyKey)
        .limit(1)
        .get();
    if (!existingSnap.empty) {
        const existingDoc = existingSnap.docs[0];
        const ex = existingDoc.data();
        return {
            alreadyCreated: true,
            orderId: existingDoc.id,
            orderNumber: ex.orderNumber,
            status: ex.status,
            subtotal: ex.subtotal,
            discountAmount: ex.discountAmount,
            deliveryFee: ex.deliveryFee,
            totalAmount: ex.totalAmount,
            fulfillmentType: ex.fulfillmentType,
            preferredDate: ex.preferredDeliveryDate,
            timeSlot: ex.deliveryTimeSlot,
            paymentMethod: ex.paymentMethod,
            createdAt: ex.createdAt,
        };
    }
    const settingsDoc = await db.collection('storeSettings').doc('main').get();
    const settings = settingsDoc.data();
    if (!settings || !settings.acceptingOrders) {
        throw new https_1.HttpsError('failed-precondition', 'The Sweet Fix is temporarily not accepting new orders.');
    }
    const fulfillmentType = input.fulfillmentType === 'pickup' ? 'pickup' : 'delivery';
    if (fulfillmentType === 'delivery' && !settings.deliveryEnabled) {
        throw new https_1.HttpsError('failed-precondition', 'Delivery is currently disabled.');
    }
    if (fulfillmentType === 'pickup' && !settings.pickupEnabled) {
        throw new https_1.HttpsError('failed-precondition', 'Self-pickup is currently disabled.');
    }
    if (!settings.offlinePaymentEnabled) {
        throw new https_1.HttpsError('failed-precondition', 'Offline payment is currently disabled.');
    }
    const minDate = addDaysUtcDate(Number(settings.preorderLeadDays ?? 1));
    const maxDate = addDaysUtcDate(Number(settings.maxPreorderDays ?? 14));
    if (!input.preferredDate || input.preferredDate < minDate || input.preferredDate > maxDate) {
        throw new https_1.HttpsError('invalid-argument', `Please choose a pre-order date between ${minDate} and ${maxDate}.`);
    }
    const slots = Array.isArray(settings.availableTimeSlots)
        ? settings.availableTimeSlots
        : [];
    if (!input.timeSlot || !slots.includes(input.timeSlot)) {
        throw new https_1.HttpsError('invalid-argument', 'Selected time slot is unavailable.');
    }
    if (!input.customerName?.trim() ||
        !input.mobile?.trim() ||
        !input.whatsapp?.trim() ||
        !input.email?.trim()) {
        throw new https_1.HttpsError('invalid-argument', 'Full name, mobile, WhatsApp, and email are required.');
    }
    if (fulfillmentType === 'delivery' &&
        (!input.doorNumber?.trim() ||
            !input.streetName?.trim() ||
            !input.area?.trim() ||
            !input.city?.trim() ||
            !input.state?.trim() ||
            !input.postalCode?.trim())) {
        throw new https_1.HttpsError('invalid-argument', 'Complete delivery address and PIN code are required.');
    }
    const pricing = await computeAuthoritativePricing({
        uid,
        couponCode: input.couponCode,
        fulfillmentType,
        postalCode: input.postalCode,
    });
    if (!pricing.valid || pricing.lineItems.length === 0) {
        throw new https_1.HttpsError('failed-precondition', pricing.message || 'Unable to verify cart.');
    }
    if (fulfillmentType === 'delivery' && !pricing.deliveryZoneId) {
        throw new https_1.HttpsError('failed-precondition', `Sorry, delivery is not currently available for PIN code ${input.postalCode}.`);
    }
    const totalUnits = pricing.lineItems.reduce((s, li) => s + li.quantity, 0);
    const counterRef = db.collection('counters').doc('orders');
    const orderRef = db.collection('orders').doc();
    const createdAtIso = new Date().toISOString();
    const result = await db.runTransaction(async (tx) => {
        // Check capacity
        const sameDateOrders = await tx.get(db
            .collection('orders')
            .where('preferredDeliveryDate', '==', input.preferredDate));
        let bookedUnits = 0;
        for (const d of sameDateOrders.docs) {
            const o = d.data();
            if (o.status === 'cancelled')
                continue;
            const items = Array.isArray(o.items) ? o.items : [];
            bookedUnits += items.reduce((s, it) => s + Number(it.quantity ?? 0), 0);
        }
        const dailyCap = Number(settings.dailyBakingCapacity ?? 30);
        if (bookedUnits + totalUnits > dailyCap) {
            throw new https_1.HttpsError('resource-exhausted', `Daily baking capacity (${dailyCap} units) exceeded for ${input.preferredDate}.`);
        }
        // Verify & lock stock for every product
        const productSnaps = await Promise.all(pricing.lineItems.map((li) => tx.get(db.collection('products').doc(li.productId))));
        for (let i = 0; i < pricing.lineItems.length; i++) {
            const li = pricing.lineItems[i];
            const pSnap = productSnaps[i];
            if (!pSnap.exists) {
                throw new https_1.HttpsError('not-found', `Product "${li.productName}" no longer exists.`);
            }
            const pData = pSnap.data();
            const stock = Number(pData.stockQuantity ?? 0);
            if (!pData.isActive || pData.isArchived || !pData.isAvailable || stock < li.quantity) {
                throw new https_1.HttpsError('failed-precondition', `Insufficient stock for "${li.productName}". Only ${stock} remaining.`);
            }
            const nextStock = stock - li.quantity;
            tx.update(pSnap.ref, {
                stockQuantity: nextStock,
                isAvailable: nextStock > 0 ? Boolean(pData.isAvailable) : false,
                updatedAt: createdAtIso,
            });
        }
        // Generate sequential SF-1001+ order number
        const counterSnap = await tx.get(counterRef);
        const nextNumber = counterSnap.exists ? Number(counterSnap.data()?.nextNumber ?? 1001) : 1001;
        const orderNumber = `SF-${nextNumber}`;
        tx.set(counterRef, { nextNumber: nextNumber + 1 }, { merge: true });
        // Increment coupon usage count if applied
        if (pricing.couponDocId) {
            tx.update(db.collection('coupons').doc(pricing.couponDocId), {
                usedCount: firestore_1.FieldValue.increment(1),
            });
        }
        // Create order document
        tx.set(orderRef, {
            orderNumber,
            userId: uid,
            idempotencyKey: input.idempotencyKey,
            fulfillmentType,
            customerName: input.customerName.trim(),
            customerEmail: input.email.trim(),
            customerPhone: input.mobile.trim(),
            whatsappNumber: input.whatsapp.trim(),
            doorNumber: fulfillmentType === 'delivery' ? input.doorNumber?.trim() || null : null,
            streetName: fulfillmentType === 'delivery' ? input.streetName?.trim() || null : null,
            area: fulfillmentType === 'delivery' ? input.area?.trim() || null : null,
            city: fulfillmentType === 'delivery' ? input.city?.trim() || null : null,
            state: fulfillmentType === 'delivery' ? input.state?.trim() || null : null,
            postalCode: fulfillmentType === 'delivery' ? input.postalCode?.trim() || null : null,
            landmark: fulfillmentType === 'delivery' ? input.landmark?.trim() || null : null,
            deliveryZoneId: pricing.deliveryZoneId,
            couponId: pricing.couponDocId,
            appliedCouponCode: pricing.appliedCouponCode,
            preferredDeliveryDate: input.preferredDate,
            deliveryTimeSlot: input.timeSlot,
            paymentMethod: 'offline_test',
            paymentStatus: 'pending',
            refundStatus: 'none',
            refundAmount: 0,
            status: 'order_placed',
            subtotal: pricing.subtotal,
            discountAmount: pricing.discountAmount,
            deliveryFee: pricing.deliveryFee,
            totalAmount: pricing.finalTotal,
            customerNote: input.specialInstructions?.trim() || null,
            cancellationReason: null,
            cancelledAt: null,
            invoiceStoragePath: null,
            items: pricing.lineItems.map((li, idx) => ({
                id: `${orderRef.id}-${idx}`,
                ...li,
            })),
            statusHistory: [
                {
                    id: `${orderRef.id}-hist-0`,
                    status: 'order_placed',
                    note: `Pre-order placed for ${input.preferredDate} (${input.timeSlot}).`,
                    changedBy: uid,
                    createdAt: createdAtIso,
                },
            ],
            createdAt: createdAtIso,
            updatedAt: createdAtIso,
        });
        // Clear user's cart items inside transaction
        const cartDocs = await tx.get(db.collection('users').doc(uid).collection('cartItems'));
        for (const cDoc of cartDocs.docs) {
            tx.delete(cDoc.ref);
        }
        // Create notification
        const notifRef = db.collection('notifications').doc();
        tx.set(notifRef, {
            userId: uid,
            title: `Order ${orderNumber} Placed`,
            body: `Your ${fulfillmentType} pre-order for ${input.preferredDate} (${input.timeSlot}) has been placed.`,
            type: 'order',
            isRead: false,
            actionUrl: `/orders/${orderNumber}`,
            createdAt: createdAtIso,
        });
        return {
            alreadyCreated: false,
            orderId: orderRef.id,
            orderNumber,
            status: 'order_placed',
            subtotal: pricing.subtotal,
            discountAmount: pricing.discountAmount,
            deliveryFee: pricing.deliveryFee,
            totalAmount: pricing.finalTotal,
            fulfillmentType,
            preferredDate: input.preferredDate,
            timeSlot: input.timeSlot,
            paymentMethod: 'offline_test',
            createdAt: createdAtIso,
        };
    });
    return result;
});
exports.adminUpdateOrderStatus = (0, https_1.onCall)({ region: REGION }, async (request) => {
    await assertAdmin(request.auth?.uid, request.auth?.token?.role);
    const input = (request.data ?? {});
    if (!input.orderId || !input.newStatus || !VALID_STATUSES.includes(input.newStatus)) {
        throw new https_1.HttpsError('invalid-argument', 'Valid orderId and status are required.');
    }
    const nextStatus = input.newStatus;
    const cleanReason = input.cancellationReason?.trim() || null;
    if (nextStatus === 'cancelled' && !cleanReason) {
        throw new https_1.HttpsError('invalid-argument', 'A cancellation reason is required when cancelling or rejecting an order.');
    }
    const orderRef = db.collection('orders').doc(input.orderId);
    const nowIso = new Date().toISOString();
    return db.runTransaction(async (tx) => {
        const orderSnap = await tx.get(orderRef);
        if (!orderSnap.exists) {
            throw new https_1.HttpsError('not-found', 'Order not found.');
        }
        const order = orderSnap.data();
        const currentStatus = order.status;
        const history = Array.isArray(order.statusHistory)
            ? [...order.statusHistory]
            : [];
        if (currentStatus === 'cancelled' && nextStatus === 'cancelled') {
            return { orderId: orderRef.id, orderNumber: order.orderNumber, status: currentStatus };
        }
        const patch = {
            status: nextStatus,
            updatedAt: nowIso,
        };
        if (nextStatus === 'cancelled' && currentStatus !== 'cancelled') {
            // Restore stock for each ordered product
            const items = Array.isArray(order.items)
                ? order.items
                : [];
            for (const item of items) {
                if (!item.productId)
                    continue;
                const pRef = db.collection('products').doc(item.productId);
                const pSnap = await tx.get(pRef);
                if (pSnap.exists) {
                    tx.update(pRef, {
                        stockQuantity: Number(pSnap.data()?.stockQuantity ?? 0) + Number(item.quantity ?? 0),
                        isAvailable: true,
                        updatedAt: nowIso,
                    });
                }
            }
            if (order.couponId) {
                const cRef = db.collection('coupons').doc(String(order.couponId));
                const cSnap = await tx.get(cRef);
                if (cSnap.exists) {
                    tx.update(cRef, {
                        usedCount: Math.max(0, Number(cSnap.data()?.usedCount ?? 0) - 1),
                    });
                }
            }
            const wasPaid = order.paymentStatus === 'captured' || order.paymentStatus === 'authorized';
            patch.paymentStatus = wasPaid ? 'refunded' : 'failed';
            patch.refundStatus = wasPaid ? 'processed' : 'none';
            patch.refundAmount = wasPaid ? Number(order.totalAmount ?? 0) : 0;
            patch.cancellationReason = cleanReason;
            patch.cancelledAt = nowIso;
            history.push({
                id: `${orderRef.id}-hist-${history.length}`,
                status: 'cancelled',
                note: [
                    'Order cancelled',
                    cleanReason,
                    input.note?.trim() || null,
                ]
                    .filter(Boolean)
                    .join(' — '),
                changedBy: request.auth?.uid ?? null,
                createdAt: nowIso,
            });
        }
        else {
            if (nextStatus === 'delivered' && order.paymentStatus === 'pending') {
                patch.paymentStatus = 'captured';
            }
            history.push({
                id: `${orderRef.id}-hist-${history.length}`,
                status: nextStatus,
                note: input.note?.trim() ||
                    `Status updated to ${nextStatus.replace(/_/g, ' ')}`,
                changedBy: request.auth?.uid ?? null,
                createdAt: nowIso,
            });
        }
        patch.statusHistory = history;
        tx.update(orderRef, patch);
        if (order.userId) {
            const notifRef = db.collection('notifications').doc();
            tx.set(notifRef, {
                userId: order.userId,
                title: `Order ${order.orderNumber} Update`,
                body: nextStatus === 'cancelled'
                    ? `Order ${order.orderNumber} was cancelled: ${cleanReason}`
                    : `Order ${order.orderNumber} is now ${nextStatus.replace(/_/g, ' ')}.`,
                type: 'order',
                isRead: false,
                actionUrl: `/orders/${order.orderNumber}`,
                createdAt: nowIso,
            });
        }
        return {
            orderId: orderRef.id,
            orderNumber: order.orderNumber,
            status: nextStatus,
        };
    });
});
//# sourceMappingURL=index.js.map