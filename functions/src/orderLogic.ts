export type OrderPaymentMethod = 'cod' | 'bank_transfer' | 'easypaisa' | 'jazzcash';
export type OrderStatusType =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export interface RequestedOrderItem {
  productId: string;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface PlaceOrderRequestInput {
  idempotencyKey?: string;
  customer: {
    fullName: string;
    phone: string;
    whatsapp?: string;
    email?: string;
  };
  shippingAddress: {
    addressLine: string;
    city: string;
    postalCode?: string;
  };
  items: RequestedOrderItem[];
  couponCode?: string;
  paymentMethod: OrderPaymentMethod;
  notes?: string;
}

export interface ProductSnapshotRecord {
  id: string;
  title: string;
  sku: string;
  price: number;
  discountPrice?: number;
  stock: number;
  images?: string[];
  status: string;
  isPublished: boolean;
}

export interface StoreSettingsSnapshot {
  deliveryCharges?: number;
  freeDeliveryThreshold?: number;
  codEnabled?: boolean;
  bankTransferEnabled?: boolean;
  easypaisaEnabled?: boolean;
  jazzcashEnabled?: boolean;
}

export interface CouponSnapshot {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  expiryDate?: string;
  isActive: boolean;
}

export interface AggregatedOrderCalculation {
  productTotalQty: Record<string, number>;
  uniqueProductIds: string[];
  validatedItems: Array<{
    productId: string;
    title: string;
    image: string;
    sku: string;
    price: number;
    quantity: number;
    selectedSize?: string;
    selectedColor?: string;
  }>;
  subtotal: number;
  discount: number;
  deliveryCharges: number;
  total: number;
  appliedCouponCode?: string;
}

const VALID_PAYMENT_METHODS: OrderPaymentMethod[] = [
  'cod',
  'bank_transfer',
  'easypaisa',
  'jazzcash',
];

export function normalizeOrderItems(items: RequestedOrderItem[]): {
  lineItems: RequestedOrderItem[];
  productQuantities: Record<string, number>;
  uniqueProductIds: string[];
} {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Order must include at least one item.');
  }
  if (items.length > 50) {
    throw new Error('Maximum 50 line items allowed per order.');
  }

  const productQuantities: Record<string, number> = {};
  const uniqueProductIds: string[] = [];
  const mergedLines = new Map<string, RequestedOrderItem>();

  for (const raw of items) {
    const productId = typeof raw?.productId === 'string' ? raw.productId.trim() : '';
    const quantity = Number(raw?.quantity);
    if (!productId || productId.length > 128) {
      throw new Error('Invalid product identifier in order items.');
    }
    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 50) {
      throw new Error(`Invalid quantity for product "${productId}". Quantity must be a positive integer up to 50.`);
    }

    const selectedSize =
      typeof raw.selectedSize === 'string' && raw.selectedSize.trim()
        ? raw.selectedSize.trim().slice(0, 64)
        : undefined;
    const selectedColor =
      typeof raw.selectedColor === 'string' && raw.selectedColor.trim()
        ? raw.selectedColor.trim().slice(0, 64)
        : undefined;

    if (!productQuantities[productId]) {
      productQuantities[productId] = 0;
      uniqueProductIds.push(productId);
    }
    productQuantities[productId] += quantity;

    const lineKey = `${productId}::${selectedSize || ''}::${selectedColor || ''}`;
    const existing = mergedLines.get(lineKey);
    if (existing) {
      existing.quantity += quantity;
    } else {
      mergedLines.set(lineKey, {
        productId,
        quantity,
        selectedSize,
        selectedColor,
      });
    }
  }

  return {
    lineItems: Array.from(mergedLines.values()),
    productQuantities,
    uniqueProductIds,
  };
}

export function validatePlaceOrderInput(input: PlaceOrderRequestInput): void {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid order payload.');
  }
  if (!input.customer || typeof input.customer.fullName !== 'string' || !input.customer.fullName.trim()) {
    throw new Error('Recipient full name is required.');
  }
  const phoneDigits = String(input.customer.phone || '').replace(/[^0-9]/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    throw new Error('A valid Pakistani contact number (10-15 digits) is required.');
  }
  if (
    !input.shippingAddress ||
    typeof input.shippingAddress.addressLine !== 'string' ||
    !input.shippingAddress.addressLine.trim()
  ) {
    throw new Error('Complete shipping address is required.');
  }
  if (typeof input.shippingAddress.city !== 'string' || !input.shippingAddress.city.trim()) {
    throw new Error('Shipping city is required.');
  }
  if (!VALID_PAYMENT_METHODS.includes(input.paymentMethod)) {
    throw new Error('Selected payment method is invalid.');
  }
}

export function isPaymentMethodEnabled(
  paymentMethod: OrderPaymentMethod,
  settings: StoreSettingsSnapshot
): boolean {
  switch (paymentMethod) {
    case 'cod':
      return settings.codEnabled ?? true;
    case 'bank_transfer':
      return settings.bankTransferEnabled ?? true;
    case 'easypaisa':
      return settings.easypaisaEnabled ?? true;
    case 'jazzcash':
      return settings.jazzcashEnabled ?? true;
    default:
      return false;
  }
}

export function computeServerOrderTotals(params: {
  items: RequestedOrderItem[];
  productsById: Record<string, ProductSnapshotRecord>;
  settings: StoreSettingsSnapshot;
  coupon?: CouponSnapshot | null;
  now?: Date;
}): AggregatedOrderCalculation {
  const { lineItems, productQuantities, uniqueProductIds } = normalizeOrderItems(params.items);
  const now = params.now || new Date();

  // Validate stock against aggregated product quantities across all variant lines
  for (const productId of uniqueProductIds) {
    const product = params.productsById[productId];
    if (!product) {
      throw new Error(`Product "${productId}" is no longer available in our catalogue.`);
    }
    if (product.status !== 'Approved' || !product.isPublished) {
      throw new Error(`Piece "${product.title}" is currently unavailable for order.`);
    }
    const requestedTotal = productQuantities[productId];
    if (!Number.isFinite(product.stock) || product.stock < requestedTotal) {
      throw new Error(
        `Only ${Math.max(0, product.stock)} unit(s) of "${product.title}" remain in our inventory. Please adjust your quantity.`
      );
    }
  }

  let subtotal = 0;
  const validatedItems = lineItems.map((line) => {
    const product = params.productsById[line.productId];
    const hasValidDiscount =
      typeof product.discountPrice === 'number' &&
      product.discountPrice >= 0 &&
      product.discountPrice < product.price;
    const unitPrice = hasValidDiscount ? (product.discountPrice as number) : product.price;
    subtotal += unitPrice * line.quantity;

    return {
      productId: product.id,
      title: product.title,
      image: Array.isArray(product.images) && product.images.length > 0 ? product.images[0] : '',
      sku: product.sku,
      price: unitPrice,
      quantity: line.quantity,
      ...(line.selectedSize ? { selectedSize: line.selectedSize } : {}),
      ...(line.selectedColor ? { selectedColor: line.selectedColor } : {}),
    };
  });

  let discount = 0;
  let appliedCouponCode: string | undefined;
  const coupon = params.coupon;
  if (coupon && coupon.isActive) {
    const isExpired = coupon.expiryDate ? new Date(coupon.expiryDate) < now : false;
    if (!isExpired && subtotal >= (coupon.minOrderAmount ?? 0)) {
      if (coupon.discountType === 'percentage') {
        const clampedPct = Math.max(0, Math.min(100, coupon.discountValue));
        discount = Math.round((subtotal * clampedPct) / 100);
      } else {
        discount = Math.max(0, Math.min(subtotal, Math.round(coupon.discountValue)));
      }
      appliedCouponCode = coupon.code.trim().toUpperCase();
    }
  }

  const freeDeliveryThreshold =
    typeof params.settings.freeDeliveryThreshold === 'number'
      ? Math.max(0, params.settings.freeDeliveryThreshold)
      : 5000;
  const configuredDelivery =
    typeof params.settings.deliveryCharges === 'number'
      ? Math.max(0, params.settings.deliveryCharges)
      : 250;

  const isFreeDelivery = subtotal >= freeDeliveryThreshold && subtotal > 0;
  const deliveryCharges = isFreeDelivery || subtotal === 0 ? 0 : configuredDelivery;
  const total = Math.max(0, subtotal - discount + deliveryCharges);

  return {
    productTotalQty: productQuantities,
    uniqueProductIds,
    validatedItems,
    subtotal,
    discount,
    deliveryCharges,
    total,
    appliedCouponCode,
  };
}
