import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { CartProvider, useCart } from '../../src/context/CartContext';
import { Product } from '../../src/types';
import { INITIAL_SETTINGS } from '../../src/data/initialData';

const mockGetStoreSettings = vi.fn();
const mockGetCoupons = vi.fn();

vi.mock('../../src/services/storeService', () => ({
  getStoreSettings: () => mockGetStoreSettings(),
  getCoupons: () => mockGetCoupons(),
}));

const SAMPLE_PRODUCT: Product = {
  id: 'prod-1',
  title: 'Zardozi Shawl',
  description: 'Hand-embellished velvet shawl',
  category: 'clothing',
  subcategory: 'Eastern Wear',
  price: 12000,
  discountPrice: 9000,
  sku: 'NF-SHW-1',
  stock: 3,
  images: ['https://example.com/shawl.jpg'],
  status: 'Approved',
  isPublished: true,
  isFeatured: false,
  isBestSeller: false,
  isNewArrival: true,
  rating: 5,
  reviewCount: 2,
  createdAt: '2026-01-01T00:00:00Z',
};

const CartProbe: React.FC = () => {
  const {
    cart,
    subtotal,
    deliveryCharges,
    freeDeliveryThreshold,
    finalTotal,
    addToCart,
    updateQuantity,
    applyCoupon,
    removeCoupon,
  } = useCart();

  return (
    <div>
      <div data-testid="count">{cart.reduce((s, i) => s + i.quantity, 0)}</div>
      <div data-testid="subtotal">{subtotal}</div>
      <div data-testid="delivery">{deliveryCharges}</div>
      <div data-testid="threshold">{freeDeliveryThreshold}</div>
      <div data-testid="total">{finalTotal}</div>
      <button onClick={() => addToCart(SAMPLE_PRODUCT, 2, 'M', 'Ivory')}>AddTwo</button>
      <button onClick={() => updateQuantity('prod-1', 99, 'M', 'Ivory')}>ClampStock</button>
      <button onClick={() => applyCoupon('EXPIRED50')}>ApplyExpired</button>
      <button onClick={() => applyCoupon('VIP1000')}>ApplyValid</button>
      <button onClick={() => removeCoupon()}>RemoveCoupon</button>
    </div>
  );
};

describe('CartContext', () => {
  beforeEach(() => {
    localStorage.clear();
    mockGetStoreSettings.mockResolvedValue({ ...INITIAL_SETTINGS });
    mockGetCoupons.mockResolvedValue([
      {
        id: 'c1',
        code: 'EXPIRED50',
        discountType: 'percentage',
        discountValue: 50,
        minOrderAmount: 1000,
        expiryDate: '2020-01-01',
        isActive: true,
      },
      {
        id: 'c2',
        code: 'VIP1000',
        discountType: 'fixed',
        discountValue: 1000,
        minOrderAmount: 5000,
        expiryDate: '2099-01-01',
        isActive: true,
      },
    ]);
  });

  it('recovers gracefully from corrupted localStorage cart and coupon payloads', async () => {
    localStorage.setItem('nafasat_cart', '{bad-json');
    localStorage.setItem('nafasat_coupon', JSON.stringify({ code: 123 }));

    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('count').textContent).toBe('0');
      expect(screen.getByTestId('total').textContent).toBe('0');
    });
  });

  it('preserves numeric 0 delivery charges and 0 free delivery threshold', async () => {
    mockGetStoreSettings.mockResolvedValue({
      ...INITIAL_SETTINGS,
      deliveryCharges: 0,
      freeDeliveryThreshold: 0,
    });

    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('threshold').textContent).toBe('0');
    });

    await act(async () => {
      screen.getByText('AddTwo').click();
    });

    expect(screen.getByTestId('subtotal').textContent).toBe('18000');
    expect(screen.getByTestId('delivery').textContent).toBe('0');
    expect(screen.getByTestId('total').textContent).toBe('18000');
  });

  it('clamps quantity to product stock and rejects expired coupons while applying valid ones', async () => {
    render(
      <CartProvider>
        <CartProbe />
      </CartProvider>
    );

    await act(async () => {
      screen.getByText('AddTwo').click();
    });
    expect(screen.getByTestId('count').textContent).toBe('2');

    await act(async () => {
      screen.getByText('ClampStock').click();
    });
    expect(screen.getByTestId('count').textContent).toBe('3');
    expect(screen.getByTestId('subtotal').textContent).toBe('27000');

    await act(async () => {
      screen.getByText('ApplyExpired').click();
    });
    expect(screen.getByTestId('total').textContent).toBe('27000');

    await act(async () => {
      screen.getByText('ApplyValid').click();
    });
    await waitFor(() => {
      expect(screen.getByTestId('total').textContent).toBe('26000');
    });

    await act(async () => {
      screen.getByText('RemoveCoupon').click();
    });
    expect(screen.getByTestId('total').textContent).toBe('27000');
  });
});
