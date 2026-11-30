import React, { createContext, useContext, useEffect, useState } from 'react';
import { CartItem, Product, Coupon, StoreSettings } from '../types';
import { getCoupons, getStoreSettings } from '../services/storeService';
import { INITIAL_SETTINGS } from '../data/initialData';

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, selectedSize?: string, selectedColor?: string) => void;
  removeFromCart: (productId: string, selectedSize?: string, selectedColor?: string) => void;
  updateQuantity: (productId: string, quantity: number, selectedSize?: string, selectedColor?: string) => void;
  clearCart: () => void;
  cartCount: number;
  subtotal: number;
  deliveryCharges: number;
  freeDeliveryThreshold: number;
  amountNeededForFreeDelivery: number;
  isFreeDelivery: boolean;
  appliedCoupon: Coupon | null;
  discountAmount: number;
  finalTotal: number;
  applyCoupon: (code: string) => Promise<{ success: boolean; message: string }>;
  removeCoupon: () => void;
  isCartDrawerOpen: boolean;
  setIsCartDrawerOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function loadSafeCartFromStorage(): CartItem[] {
  try {
    const raw = localStorage.getItem('nafasat_cart');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item.productId === 'string' &&
        Boolean(item.product) &&
        typeof item.product.title === 'string' &&
        typeof item.quantity === 'number' &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0 &&
        typeof item.unitPrice === 'number' &&
        Number.isFinite(item.unitPrice) &&
        item.unitPrice >= 0
    );
  } catch {
    return [];
  }
}

function loadSafeCouponFromStorage(): Coupon | null {
  try {
    const raw = localStorage.getItem('nafasat_coupon');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.code === 'string' &&
      (parsed.discountType === 'percentage' || parsed.discountType === 'fixed') &&
      typeof parsed.discountValue === 'number' &&
      Number.isFinite(parsed.discountValue)
    ) {
      return parsed as Coupon;
    }
    return null;
  } catch {
    return null;
  }
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartItem[]>(loadSafeCartFromStorage);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(loadSafeCouponFromStorage);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  useEffect(() => {
    getStoreSettings()
      .then(setSettings)
      .catch(() => {
        // Keep default settings if network unavailable
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('nafasat_cart', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      if (appliedCoupon) {
        localStorage.setItem('nafasat_coupon', JSON.stringify(appliedCoupon));
      } else {
        localStorage.removeItem('nafasat_coupon');
      }
    } catch {
      // ignore storage errors
    }
  }, [appliedCoupon]);

  const addToCart = (
    product: Product,
    quantity = 1,
    selectedSize?: string,
    selectedColor?: string
  ) => {
    if (product.stock <= 0 || quantity <= 0) return;

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          item.selectedSize === selectedSize &&
          item.selectedColor === selectedColor
      );

      const hasValidDiscount =
        typeof product.discountPrice === 'number' && product.discountPrice < product.price;
      const effectivePrice = hasValidDiscount ? (product.discountPrice as number) : product.price;

      if (existingIndex > -1) {
        const updated = [...prev];
        const newQty = updated[existingIndex].quantity + quantity;
        updated[existingIndex] = {
          ...updated[existingIndex],
          product,
          unitPrice: effectivePrice,
          quantity: Math.min(newQty, product.stock),
        };
        return updated;
      }

      return [
        ...prev,
        {
          productId: product.id,
          product,
          quantity: Math.min(quantity, product.stock),
          selectedSize,
          selectedColor,
          unitPrice: effectivePrice,
        },
      ];
    });
    setIsCartDrawerOpen(true);
  };

  const removeFromCart = (productId: string, selectedSize?: string, selectedColor?: string) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.productId === productId &&
            item.selectedSize === selectedSize &&
            item.selectedColor === selectedColor
          )
      )
    );
  };

  const updateQuantity = (
    productId: string,
    quantity: number,
    selectedSize?: string,
    selectedColor?: string
  ) => {
    if (quantity <= 0) {
      removeFromCart(productId, selectedSize, selectedColor);
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (
          item.productId === productId &&
          item.selectedSize === selectedSize &&
          item.selectedColor === selectedColor
        ) {
          const maxStock = item.product.stock > 0 ? item.product.stock : 1;
          return {
            ...item,
            quantity: Math.min(quantity, maxStock),
          };
        }
        return item;
      })
    );
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const subtotal = cart.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  // Preserve valid 0 numeric settings using nullish coalescing
  const freeDeliveryThreshold = settings.freeDeliveryThreshold ?? 5000;
  const configuredDeliveryCharges = settings.deliveryCharges ?? 250;
  const isFreeDelivery = subtotal >= freeDeliveryThreshold && subtotal > 0;
  const deliveryCharges =
    isFreeDelivery || subtotal === 0 ? 0 : configuredDeliveryCharges;
  const amountNeededForFreeDelivery = Math.max(0, freeDeliveryThreshold - subtotal);

  let discountAmount = 0;
  if (appliedCoupon && appliedCoupon.isActive !== false) {
    const isExpired =
      appliedCoupon.expiryDate && new Date(appliedCoupon.expiryDate) < new Date();
    if (!isExpired && subtotal >= (appliedCoupon.minOrderAmount ?? 0)) {
      if (appliedCoupon.discountType === 'percentage') {
        const pct = Math.max(0, Math.min(100, appliedCoupon.discountValue));
        discountAmount = Math.round((subtotal * pct) / 100);
      } else {
        discountAmount = Math.max(0, Math.min(subtotal, Math.round(appliedCoupon.discountValue)));
      }
    }
  }

  const finalTotal = Math.max(0, subtotal - discountAmount + deliveryCharges);

  const applyCoupon = async (code: string): Promise<{ success: boolean; message: string }> => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      return { success: false, message: 'Please enter a valid coupon code.' };
    }

    try {
      const coupons = await getCoupons();
      const found = coupons.find(
        (c) => c.code.toUpperCase() === cleanCode && c.isActive
      );

      if (!found) {
        return { success: false, message: 'Invalid or expired coupon code.' };
      }

      if (subtotal < found.minOrderAmount) {
        return {
          success: false,
          message: `Minimum order amount of Rs. ${found.minOrderAmount.toLocaleString()} required for this coupon.`,
        };
      }

      if (found.expiryDate && new Date(found.expiryDate) < new Date()) {
        return { success: false, message: 'This promotional voucher has expired.' };
      }

      setAppliedCoupon(found);
      const savedAmount =
        found.discountType === 'percentage'
          ? Math.round((subtotal * found.discountValue) / 100)
          : Math.min(subtotal, found.discountValue);

      return {
        success: true,
        message: `Voucher ${found.code} applied! Saved Rs. ${
          found.discountType === 'percentage'
            ? `${found.discountValue}% (Rs. ${savedAmount.toLocaleString()})`
            : savedAmount.toLocaleString()
        }.`,
      };
    } catch {
      return { success: false, message: 'Could not verify coupon. Please try again.' };
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartCount,
        subtotal,
        deliveryCharges,
        freeDeliveryThreshold,
        amountNeededForFreeDelivery,
        isFreeDelivery,
        appliedCoupon,
        discountAmount,
        finalTotal,
        applyCoupon,
        removeCoupon,
        isCartDrawerOpen,
        setIsCartDrawerOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
