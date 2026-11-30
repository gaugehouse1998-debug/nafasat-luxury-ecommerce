import { describe, it, expect } from 'vitest';
import {
  computeServerOrderTotals,
  isPaymentMethodEnabled,
  normalizeOrderItems,
  validatePlaceOrderInput,
  ProductSnapshotRecord,
  StoreSettingsSnapshot,
  CouponSnapshot,
} from '../../functions/src/orderLogic';

const BASE_PRODUCTS: Record<string, ProductSnapshotRecord> = {
  'prod-ring': {
    id: 'prod-ring',
    title: 'Mughal Polki Ring',
    sku: 'NF-JWL-01',
    price: 18000,
    discountPrice: 15000,
    stock: 4,
    images: ['https://example.com/ring.jpg'],
    status: 'Approved',
    isPublished: true,
  },
  'prod-serum': {
    id: 'prod-serum',
    title: 'Saffron Glow Serum',
    sku: 'NF-SKN-01',
    price: 4200,
    stock: 10,
    images: ['https://example.com/serum.jpg'],
    status: 'Approved',
    isPublished: true,
  },
  'prod-draft': {
    id: 'prod-draft',
    title: 'Unreleased Couture Gown',
    sku: 'NF-CL-99',
    price: 45000,
    stock: 5,
    images: [],
    status: 'Draft',
    isPublished: false,
  },
};

const BASE_SETTINGS: StoreSettingsSnapshot = {
  deliveryCharges: 350,
  freeDeliveryThreshold: 10000,
  codEnabled: true,
  bankTransferEnabled: true,
  easypaisaEnabled: false,
  jazzcashEnabled: true,
};

describe('Cloud Functions Server Order Logic', () => {
  it('computes authoritative subtotal, coupon discount, and delivery from catalog prices', () => {
    const coupon: CouponSnapshot = {
      code: 'nafasat10',
      discountType: 'percentage',
      discountValue: 10,
      minOrderAmount: 2000,
      expiryDate: '2099-12-31',
      isActive: true,
    };

    const result = computeServerOrderTotals({
      items: [{ productId: 'prod-serum', quantity: 2 }],
      productsById: BASE_PRODUCTS,
      settings: BASE_SETTINGS,
      coupon,
      now: new Date('2026-06-01T00:00:00Z'),
    });

    // 2 * 4200 = 8400 (< 10000 threshold -> delivery 350, discount 10% = 840)
    expect(result.subtotal).toBe(8400);
    expect(result.discount).toBe(840);
    expect(result.deliveryCharges).toBe(350);
    expect(result.total).toBe(8400 - 840 + 350);
    expect(result.appliedCouponCode).toBe('NAFASAT10');
  });

  it('aggregates stock across duplicate productId variant lines to prevent split-line overselling', () => {
    // prod-ring stock is 4; requesting 3 in Size S + 2 in Size M = 5 total -> must reject
    expect(() =>
      computeServerOrderTotals({
        items: [
          { productId: 'prod-ring', quantity: 3, selectedSize: 'S' },
          { productId: 'prod-ring', quantity: 2, selectedSize: 'M' },
        ],
        productsById: BASE_PRODUCTS,
        settings: BASE_SETTINGS,
      })
    ).toThrow(/Only 4 unit\(s\)/);

    // 2 + 2 = 4 total -> succeeds and exposes aggregated productTotalQty = 4
    const valid = computeServerOrderTotals({
      items: [
        { productId: 'prod-ring', quantity: 2, selectedSize: 'S' },
        { productId: 'prod-ring', quantity: 2, selectedSize: 'M' },
      ],
      productsById: BASE_PRODUCTS,
      settings: BASE_SETTINGS,
    });
    expect(valid.productTotalQty['prod-ring']).toBe(4);
    expect(valid.subtotal).toBe(60000);
    expect(valid.deliveryCharges).toBe(0);
  });

  it('preserves valid 0 deliveryCharges and 0 freeDeliveryThreshold instead of overwriting with defaults', () => {
    const zeroCharge = computeServerOrderTotals({
      items: [{ productId: 'prod-serum', quantity: 1 }],
      productsById: BASE_PRODUCTS,
      settings: {
        deliveryCharges: 0,
        freeDeliveryThreshold: 50000,
      },
    });
    expect(zeroCharge.deliveryCharges).toBe(0);

    const zeroThreshold = computeServerOrderTotals({
      items: [{ productId: 'prod-serum', quantity: 1 }],
      productsById: BASE_PRODUCTS,
      settings: {
        deliveryCharges: 500,
        freeDeliveryThreshold: 0,
      },
    });
    expect(zeroThreshold.deliveryCharges).toBe(0);
  });

  it('rejects unpublished/draft products, expired coupons, and invalid quantities', () => {
    expect(() =>
      computeServerOrderTotals({
        items: [{ productId: 'prod-draft', quantity: 1 }],
        productsById: BASE_PRODUCTS,
        settings: BASE_SETTINGS,
      })
    ).toThrow(/currently unavailable/);

    expect(() => normalizeOrderItems([{ productId: 'prod-ring', quantity: 0 }])).toThrow(
      /positive integer/
    );
    expect(() => normalizeOrderItems([{ productId: 'prod-ring', quantity: 1.5 }])).toThrow(
      /positive integer/
    );

    const expiredCoupon: CouponSnapshot = {
      code: 'OLD20',
      discountType: 'fixed',
      discountValue: 1000,
      minOrderAmount: 0,
      expiryDate: '2020-01-01',
      isActive: true,
    };
    const res = computeServerOrderTotals({
      items: [{ productId: 'prod-serum', quantity: 1 }],
      productsById: BASE_PRODUCTS,
      settings: BASE_SETTINGS,
      coupon: expiredCoupon,
      now: new Date('2026-06-01T00:00:00Z'),
    });
    expect(res.discount).toBe(0);
    expect(res.appliedCouponCode).toBeUndefined();
  });

  it('enforces payment channel availability and required shipping fields', () => {
    expect(isPaymentMethodEnabled('cod', BASE_SETTINGS)).toBe(true);
    expect(isPaymentMethodEnabled('easypaisa', BASE_SETTINGS)).toBe(false);

    expect(() =>
      validatePlaceOrderInput({
        customer: { fullName: 'Ayesha', phone: '03001234567' },
        shippingAddress: { addressLine: 'Street 4, DHA Phase 5', city: 'Lahore' },
        items: [{ productId: 'prod-serum', quantity: 1 }],
        paymentMethod: 'cod',
      })
    ).not.toThrow();

    expect(() =>
      validatePlaceOrderInput({
        customer: { fullName: 'Ayesha', phone: '123' },
        shippingAddress: { addressLine: 'Street 4', city: 'Lahore' },
        items: [{ productId: 'prod-serum', quantity: 1 }],
        paymentMethod: 'cod',
      })
    ).toThrow(/Pakistani contact number/);
  });
});
