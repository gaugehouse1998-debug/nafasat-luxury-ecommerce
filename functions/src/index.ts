import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onCall, HttpsError, CallableRequest } from 'firebase-functions/v2/https';
import {
  computeServerOrderTotals,
  isPaymentMethodEnabled,
  normalizeOrderItems,
  OrderStatusType,
  PlaceOrderRequestInput,
  ProductSnapshotRecord,
  StoreSettingsSnapshot,
  CouponSnapshot,
  validatePlaceOrderInput,
} from './orderLogic';

const NAMED_DATABASE_ID = 'ai-studio-nafasatluxuryeco-87ef4751-3fbe-4f86-a3ab-55e46bbb8975';
const ENFORCE_APP_CHECK = process.env.ENFORCE_APP_CHECK === 'true';

if (getApps().length === 0) {
  initializeApp();
}

const db = getFirestore(NAMED_DATABASE_ID);

const VALID_ORDER_STATUSES: OrderStatusType[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
];

function requireAuth(request: CallableRequest<unknown>): { uid: string; email: string } {
  if (!request.auth || !request.auth.uid) {
    throw new HttpsError(
      'unauthenticated',
      'Customer authentication is required to perform this action.'
    );
  }
  return {
    uid: request.auth.uid,
    email: typeof request.auth.token?.email === 'string' ? request.auth.token.email : '',
  };
}

function requireAdmin(request: CallableRequest<unknown>): { uid: string; email: string } {
  const authInfo = requireAuth(request);
  if (request.auth?.token?.admin !== true) {
    throw new HttpsError(
      'permission-denied',
      'Administrator custom claim is required for this operation.'
    );
  }
  return authInfo;
}

function generateOrderRef(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `NF-${ts}-${rand}`;
}

export const placeOrder = onCall(
  { enforceAppCheck: ENFORCE_APP_CHECK, cors: true },
  async (request) => {
    const authUser = requireAuth(request);
    const input = request.data as PlaceOrderRequestInput;

    try {
      validatePlaceOrderInput(input);
    } catch (err: unknown) {
      throw new HttpsError(
        'invalid-argument',
        err instanceof Error ? err.message : 'Invalid order details.'
      );
    }

    const idempotencyKey =
      typeof input.idempotencyKey === 'string' && input.idempotencyKey.trim()
        ? input.idempotencyKey.trim().slice(0, 128)
        : undefined;

    if (idempotencyKey) {
      const existingSnap = await db
        .collection('orders')
        .where('userId', '==', authUser.uid)
        .where('idempotencyKey', '==', idempotencyKey)
        .limit(1)
        .get();

      if (!existingSnap.empty) {
        const existingDoc = existingSnap.docs[0];
        return { id: existingDoc.id, ...existingDoc.data() };
      }
    }

    const { uniqueProductIds } = (() => {
      try {
        return normalizeOrderItems(input.items);
      } catch (err: unknown) {
        throw new HttpsError(
          'invalid-argument',
          err instanceof Error ? err.message : 'Invalid order items.'
        );
      }
    })();

    const cleanCouponCode =
      typeof input.couponCode === 'string' && input.couponCode.trim()
        ? input.couponCode.trim().toUpperCase().slice(0, 30)
        : undefined;

    const orderId = generateOrderRef();

    try {
      const placedOrder = await db.runTransaction(async (tx) => {
        // PHASE 1: ALL READS FIRST
        const settingsRef = db.collection('settings').doc('general');
        const settingsSnap = await tx.get(settingsRef);
        const settings = (settingsSnap.exists ? settingsSnap.data() : {}) as StoreSettingsSnapshot;

        const productSnaps = await Promise.all(
          uniqueProductIds.map((pid) => tx.get(db.collection('products').doc(pid)))
        );

        let couponSnapshot: CouponSnapshot | null = null;
        if (cleanCouponCode) {
          const couponSnap = await tx.get(
            db.collection('coupons').where('code', '==', cleanCouponCode).limit(1)
          );
          if (!couponSnap.empty) {
            couponSnapshot = couponSnap.docs[0].data() as CouponSnapshot;
          }
        }

        // Validate payment channel after reading settings
        if (!isPaymentMethodEnabled(input.paymentMethod, settings)) {
          throw new HttpsError(
            'failed-precondition',
            'The selected payment method is currently disabled by store administration.'
          );
        }

        const productsById: Record<string, ProductSnapshotRecord> = {};
        for (let i = 0; i < uniqueProductIds.length; i += 1) {
          const pid = uniqueProductIds[i];
          const snap = productSnaps[i];
          if (snap.exists) {
            const data = snap.data() as Omit<ProductSnapshotRecord, 'id'>;
            productsById[pid] = {
              id: snap.id,
              title: data.title,
              sku: data.sku,
              price: Number(data.price),
              discountPrice:
                typeof data.discountPrice === 'number' ? Number(data.discountPrice) : undefined,
              stock: Number(data.stock),
              images: Array.isArray(data.images) ? data.images : [],
              status: String(data.status || ''),
              isPublished: Boolean(data.isPublished),
            };
          }
        }

        let calc;
        try {
          calc = computeServerOrderTotals({
            items: input.items,
            productsById,
            settings,
            coupon: couponSnapshot,
          });
        } catch (err: unknown) {
          throw new HttpsError(
            'failed-precondition',
            err instanceof Error ? err.message : 'Unable to validate items for order.'
          );
        }

        const nowIso = new Date().toISOString();
        const orderRecord = {
          id: orderId,
          orderNumber: orderId,
          userId: authUser.uid,
          isGuest: false as const,
          ...(idempotencyKey ? { idempotencyKey } : {}),
          customer: {
            fullName: input.customer.fullName.trim().slice(0, 120),
            phone: input.customer.phone.trim().slice(0, 30),
            whatsapp: (input.customer.whatsapp || input.customer.phone).trim().slice(0, 30),
            email: authUser.email || (input.customer.email || '').trim().slice(0, 256),
          },
          shippingAddress: {
            addressLine: input.shippingAddress.addressLine.trim().slice(0, 500),
            city: input.shippingAddress.city.trim().slice(0, 100),
            ...(input.shippingAddress.postalCode?.trim()
              ? { postalCode: input.shippingAddress.postalCode.trim().slice(0, 30) }
              : {}),
          },
          items: calc.validatedItems,
          subtotal: calc.subtotal,
          discount: calc.discount,
          deliveryCharges: calc.deliveryCharges,
          total: calc.total,
          ...(calc.appliedCouponCode ? { couponCode: calc.appliedCouponCode } : {}),
          paymentMethod: input.paymentMethod,
          status: 'Pending' as const,
          ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 1000) } : {}),
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        // PHASE 2: ALL WRITES AFTER READS
        for (const pid of calc.uniqueProductIds) {
          const currentStock = productsById[pid].stock;
          const deduction = calc.productTotalQty[pid];
          tx.update(db.collection('products').doc(pid), {
            stock: Math.max(0, currentStock - deduction),
            updatedAt: nowIso,
          });
        }

        tx.set(db.collection('orders').doc(orderId), orderRecord);
        return orderRecord;
      });

      return placedOrder;
    } catch (err: unknown) {
      if (err instanceof HttpsError) throw err;
      throw new HttpsError(
        'internal',
        err instanceof Error ? err.message : 'Unable to place order at this time.'
      );
    }
  }
);

export const setOrderStatus = onCall(
  { enforceAppCheck: ENFORCE_APP_CHECK, cors: true },
  async (request) => {
    const admin = requireAdmin(request);
    const data = (request.data || {}) as {
      orderId?: string;
      status?: OrderStatusType;
      trackingNumber?: string;
    };

    const orderId = typeof data.orderId === 'string' ? data.orderId.trim() : '';
    const nextStatus = data.status;

    if (!orderId) {
      throw new HttpsError('invalid-argument', 'orderId is required.');
    }
    if (!nextStatus || !VALID_ORDER_STATUSES.includes(nextStatus)) {
      throw new HttpsError('invalid-argument', 'Valid order status is required.');
    }

    const orderRef = db.collection('orders').doc(orderId);

    await db.runTransaction(async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) {
        throw new HttpsError('not-found', 'Order not found.');
      }

      const order = orderSnap.data() as {
        status: OrderStatusType;
        items?: Array<{ productId: string; quantity: number }>;
        trackingNumber?: string;
      };

      if (order.status === 'Cancelled' && nextStatus !== 'Cancelled') {
        throw new HttpsError(
          'failed-precondition',
          'Cancelled orders cannot be reopened after stock restoration.'
        );
      }

      const restockAgg: Record<string, number> = {};
      const restockProductIds: string[] = [];

      if (nextStatus === 'Cancelled' && order.status !== 'Cancelled' && Array.isArray(order.items)) {
        for (const item of order.items) {
          if (item.productId && Number.isInteger(item.quantity) && item.quantity > 0) {
            if (!restockAgg[item.productId]) {
              restockAgg[item.productId] = 0;
              restockProductIds.push(item.productId);
            }
            restockAgg[item.productId] += item.quantity;
          }
        }
      }

      const productSnaps = await Promise.all(
        restockProductIds.map((pid) => tx.get(db.collection('products').doc(pid)))
      );

      const nowIso = new Date().toISOString();

      for (let i = 0; i < restockProductIds.length; i += 1) {
        const pid = restockProductIds[i];
        const snap = productSnaps[i];
        if (snap.exists) {
          const currentStock = Number(snap.data()?.stock || 0);
          tx.update(db.collection('products').doc(pid), {
            stock: currentStock + restockAgg[pid],
            updatedAt: nowIso,
          });
        }
      }

      const updatePayload: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: nowIso,
      };
      if (typeof data.trackingNumber === 'string') {
        updatePayload.trackingNumber = data.trackingNumber.trim().slice(0, 100);
      }

      tx.update(orderRef, updatePayload);

      const logId = `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      tx.set(db.collection('activityLogs').doc(logId), {
        id: logId,
        action: 'UPDATE_ORDER_STATUS',
        details: `Order #${orderId} marked as ${nextStatus} (Tracking: ${data.trackingNumber || 'N/A'})`,
        adminUid: admin.uid,
        adminEmail: admin.email,
        timestamp: nowIso,
      });
    });

    return { ok: true, orderId, status: nextStatus };
  }
);

export const cancelOrder = onCall(
  { enforceAppCheck: ENFORCE_APP_CHECK, cors: true },
  async (request) => {
    const admin = requireAdmin(request);
    const data = (request.data || {}) as { orderId?: string; reason?: string };

    const orderId = typeof data.orderId === 'string' ? data.orderId.trim() : '';
    const reason = typeof data.reason === 'string' ? data.reason.trim().slice(0, 500) : '';

    if (!orderId) {
      throw new HttpsError('invalid-argument', 'orderId is required.');
    }

    const orderRef = db.collection('orders').doc(orderId);

    await db.runTransaction(async (tx) => {
      // PHASE 1: READ ORDER AND ALL UNIQUE PRODUCTS FIRST
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) {
        throw new HttpsError('not-found', 'Order not found.');
      }

      const order = orderSnap.data() as {
        status: OrderStatusType;
        notes?: string;
        items?: Array<{ productId: string; quantity: number }>;
      };

      if (order.status === 'Cancelled') {
        throw new HttpsError('failed-precondition', 'Order is already cancelled.');
      }

      const restockAgg: Record<string, number> = {};
      const restockProductIds: string[] = [];

      if (Array.isArray(order.items)) {
        for (const item of order.items) {
          if (item.productId && Number.isInteger(item.quantity) && item.quantity > 0) {
            if (!restockAgg[item.productId]) {
              restockAgg[item.productId] = 0;
              restockProductIds.push(item.productId);
            }
            restockAgg[item.productId] += item.quantity;
          }
        }
      }

      const productSnaps = await Promise.all(
        restockProductIds.map((pid) => tx.get(db.collection('products').doc(pid)))
      );

      const nowIso = new Date().toISOString();

      // PHASE 2: WRITE RESTOCKS & ORDER CANCELLATION
      for (let i = 0; i < restockProductIds.length; i += 1) {
        const pid = restockProductIds[i];
        const snap = productSnaps[i];
        if (snap.exists) {
          const currentStock = Number(snap.data()?.stock || 0);
          tx.update(db.collection('products').doc(pid), {
            stock: currentStock + restockAgg[pid],
            updatedAt: nowIso,
          });
        }
      }

      tx.update(orderRef, {
        status: 'Cancelled',
        notes: reason ? `${order.notes || ''} [Cancelled: ${reason}]`.trim() : order.notes || '',
        updatedAt: nowIso,
      });

      const logId = `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      tx.set(db.collection('activityLogs').doc(logId), {
        id: logId,
        action: 'CANCEL_ORDER',
        details: `Cancelled order ${orderId} and restocked inventory. Reason: ${reason || 'N/A'}`,
        adminUid: admin.uid,
        adminEmail: admin.email,
        timestamp: nowIso,
      });
    });

    return { ok: true, orderId, status: 'Cancelled' };
  }
);

export const moderateReview = onCall(
  { enforceAppCheck: ENFORCE_APP_CHECK, cors: true },
  async (request) => {
    const admin = requireAdmin(request);
    const data = (request.data || {}) as {
      reviewId?: string;
      decision?: 'approved' | 'rejected' | 'pending';
    };

    const reviewId = typeof data.reviewId === 'string' ? data.reviewId.trim() : '';
    const decision = data.decision;

    if (!reviewId) {
      throw new HttpsError('invalid-argument', 'reviewId is required.');
    }
    if (!decision || !['approved', 'rejected', 'pending'].includes(decision)) {
      throw new HttpsError('invalid-argument', 'Valid moderation decision is required.');
    }

    const reviewRef = db.collection('reviews').doc(reviewId);
    const reviewSnap = await reviewRef.get();
    if (!reviewSnap.exists) {
      throw new HttpsError('not-found', 'Review not found.');
    }

    const reviewData = reviewSnap.data() as { productId?: string };
    const productId = reviewData.productId;
    const nowIso = new Date().toISOString();

    await reviewRef.update({
      status: decision,
      isApproved: decision === 'approved',
      moderatedBy: admin.email || admin.uid,
      moderatedAt: nowIso,
    });

    if (productId) {
      const approvedSnap = await db
        .collection('reviews')
        .where('productId', '==', productId)
        .where('status', '==', 'approved')
        .get();

      const ratings: number[] = [];
      approvedSnap.forEach((docSnap) => {
        const r = Number(docSnap.data()?.rating);
        if (Number.isFinite(r) && r >= 1 && r <= 5) {
          ratings.push(r);
        }
      });

      const count = ratings.length;
      const avg = count > 0 ? Math.round((ratings.reduce((a, b) => a + b, 0) / count) * 10) / 10 : 5.0;

      const productRef = db.collection('products').doc(productId);
      const productSnap = await productRef.get();
      if (productSnap.exists) {
        await productRef.update({
          rating: avg,
          reviewCount: count,
          updatedAt: nowIso,
        });
      }
    }

    const logId = `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    await db.collection('activityLogs').doc(logId).set({
      id: logId,
      action: 'MODERATE_REVIEW',
      details: `Marked review ${reviewId} as ${decision}`,
      adminUid: admin.uid,
      adminEmail: admin.email,
      timestamp: nowIso,
    });

    return { ok: true, reviewId, status: decision };
  }
);
