export type ProductCategory = 'jewellery' | 'skincare' | 'clothing';

export type ProductStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected'
  | 'Published'
  | 'Unpublished';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type PaymentMethod = 'cod' | 'bank_transfer' | 'easypaisa' | 'jazzcash';

export interface Address {
  id: string;
  fullName: string;
  phone: string;
  addressLine: string;
  city: string;
  postalCode?: string;
  isDefault?: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  phoneNumber?: string;
  role: 'admin' | 'customer';
  addresses?: Address[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductSpecs {
  // Jewellery
  material?: string;
  gemstone?: string;
  karat?: string;
  jewelryType?: string;
  // Skincare
  skinType?: string;
  ingredients?: string;
  usage?: string;
  volume?: string;
  expiry?: string;
  // Clothing
  fabric?: string;
  careInstructions?: string;
  measurements?: Record<string, string>;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  category: ProductCategory;
  subcategory: string;
  price: number;
  discountPrice?: number;
  sku: string;
  stock: number;
  images: string[]; // Maximum 4 images
  imageStoragePaths?: string[];
  colors?: string[];
  sizes?: string[];
  specs?: ProductSpecs;
  status: ProductStatus;
  rejectionNote?: string;
  approvedBy?: string;
  approvedAt?: string;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  isNewArrival?: boolean;
  isPublished: boolean;
  rating?: number;
  reviewCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: ProductCategory;
  description: string;
  image: string;
  subcategories: string[];
  order: number;
}

export interface CartItem {
  productId: string;
  product: Product;
  selectedSize?: string;
  selectedColor?: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderItem {
  productId: string;
  title: string;
  image: string;
  sku: string;
  price: number;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string; // Authenticated user ID is strictly required
  isGuest: false; // Guest checkout is permanently disabled
  customer: {
    fullName: string;
    phone: string;
    whatsapp: string;
    email: string;
  };
  shippingAddress: {
    addressLine: string;
    city: string;
    postalCode?: string;
  };
  items: OrderItem[];
  subtotal: number;
  discount: number;
  deliveryCharges: number;
  total: number;
  couponCode?: string;
  idempotencyKey?: string;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  trackingNumber?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  buttonText: string;
  buttonLink: string;
  badge?: string;
  order: number;
  isActive: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  expiryDate?: string;
  isActive: boolean;
}

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Review {
  id: string;
  productId: string;
  productName: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  isApproved: boolean;
  moderatedBy?: string;
  moderatedAt?: string;
  createdAt: string;
}

export interface Subscriber {
  id: string;
  email: string;
  subscribedAt: string;
}

export interface CustomerSummary {
  uid: string;
  email: string;
  displayName: string;
  phoneNumber: string;
  totalOrders: number;
  totalSpent: number;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  details: string;
  adminUid: string;
  adminEmail: string;
  timestamp: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  address: string;
  announcementBarText: string;
  announcementBarEnabled: boolean;
  deliveryCharges: number;
  freeDeliveryThreshold: number;
  codEnabled: boolean;
  bankTransferEnabled: boolean;
  bankDetails: string;
  easypaisaEnabled: boolean;
  easypaisaDetails: string;
  jazzcashEnabled: boolean;
  jazzcashDetails: string;
  returnPolicy: string;
  updatedAt?: string;
}

export interface FilterState {
  category?: ProductCategory | 'all';
  subcategory?: string;
  minPrice?: number;
  maxPrice?: number;
  color?: string;
  size?: string;
  inStockOnly?: boolean;
  searchQuery?: string;
  sortBy?: 'newest' | 'price-asc' | 'price-desc' | 'rating' | 'best-selling';
}
