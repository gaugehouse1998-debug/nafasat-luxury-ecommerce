import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import { User } from 'firebase/auth';
import {
  db,
  storage,
  handleFirestoreError,
  OperationType,
  auth,
} from '../firebase';
import {
  Product,
  CategoryItem,
  Banner,
  Coupon,
  StoreSettings,
  Order,
  Review,
  ReviewStatus,
  UserProfile,
  OrderStatus,
  ActivityLog,
  Subscriber,
  CustomerSummary,
  PaymentMethod,
} from '../types';
import {
  INITIAL_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_BANNERS,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
} from '../data/initialData';

// -------------------------------------------------------------
// ADMIN CHECK (STRICT SERVER CUSTOM CLAIMS ONLY)
// -------------------------------------------------------------
export async function checkIsAdmin(
  userOrUid?: User | string | null,
  forceRefresh = false
): Promise<boolean> {
  const targetUser =
    userOrUid && typeof userOrUid !== 'string' ? userOrUid : auth.currentUser;

  if (!targetUser) return false;
  if (typeof userOrUid === 'string' && targetUser.uid !== userOrUid) {
    return false;
  }

  try {
    const tokenResult = await targetUser.getIdTokenResult(forceRefresh);
    return tokenResult.claims?.admin === true;
  } catch {
    return false;
  }
}

// -------------------------------------------------------------
// ACTIVITY LOGGING
// -------------------------------------------------------------
export async function logAdminActivity(action: string, details: string): Promise<void> {
  const user = auth.currentUser;
  const logId = `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  try {
    const logEntry: ActivityLog = {
      id: logId,
      action,
      details,
      adminUid: user?.uid || 'system',
      adminEmail: user?.email || 'admin',
      timestamp: new Date().toISOString(),
    };
    await setDoc(doc(db, 'activityLogs', logId), logEntry);
  } catch (err) {
    console.warn('Activity log error (non-fatal):', err);
  }
}

export async function getActivityLogs(): Promise<ActivityLog[]> {
  const path = 'activityLogs';
  try {
    const snap = await getDocs(collection(db, path));
    const logs: ActivityLog[] = [];
    snap.forEach((d) => logs.push(d.data() as ActivityLog));
    return logs.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// -------------------------------------------------------------
// IMAGE UPLOAD & OPTIMIZATION HELPER (NO BASE64 FALLBACK)
// -------------------------------------------------------------
export async function compressImage(
  file: File,
  maxDim = 1600,
  quality = 0.85
): Promise<{ blob: Blob; contentType: string; ext: string }> {
  const fallbackExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fallbackType = file.type || 'image/jpeg';

  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.FileReader) {
      resolve({ blob: file, contentType: fallbackType, ext: fallbackExt });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ blob: file, contentType: fallbackType, ext: fallbackExt });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (blob && blob.type === 'image/webp') {
              resolve({ blob, contentType: 'image/webp', ext: 'webp' });
            } else if (blob) {
              resolve({
                blob,
                contentType: blob.type || fallbackType,
                ext: blob.type === 'image/png' ? 'png' : 'jpg',
              });
            } else {
              resolve({ blob: file, contentType: fallbackType, ext: fallbackExt });
            }
          },
          'image/webp',
          quality
        );
      };
      img.onerror = () =>
        resolve({ blob: file, contentType: fallbackType, ext: fallbackExt });
      img.src = (e.target?.result as string) || '';
    };
    reader.onerror = () =>
      resolve({ blob: file, contentType: fallbackType, ext: fallbackExt });
    reader.readAsDataURL(file);
  });
}

export async function uploadImageFile(
  file: File,
  folder: string,
  onProgress?: (percent: number) => void
): Promise<{ url: string; storagePath: string }> {
  const validMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
  if (!validMimes.includes(file.type.toLowerCase())) {
    throw new Error('Only JPG, JPEG, PNG, and WEBP image formats are supported.');
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image file size must not exceed 5MB.');
  }

  if (onProgress) onProgress(15);

  const { blob, contentType, ext } = await compressImage(file);
  if (blob.size > 5 * 1024 * 1024) {
    throw new Error('Processed image exceeds the 5MB Firebase Storage limit.');
  }
  if (onProgress) onProgress(40);

  const timestamp = Date.now();
  const baseName = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .toLowerCase()
    .slice(0, 60);
  const storagePath = `${folder}/${timestamp}_${baseName}.${ext}`;
  const storageRef = ref(storage, storagePath);

  const uploadTask = uploadBytesResumable(storageRef, blob, {
    contentType,
  });

  return await new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const p = Math.round(
            40 + (snapshot.bytesTransferred / snapshot.totalBytes) * 55
          );
          if (onProgress) onProgress(p);
        }
      },
      (error) => {
        reject(
          new Error(
            error?.message ||
              'Firebase Storage upload failed. Verify admin permissions and Storage rules.'
          )
        );
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          if (onProgress) onProgress(100);
          resolve({
            url: downloadUrl,
            storagePath,
          });
        } catch (err: unknown) {
          reject(
            new Error(
              err instanceof Error
                ? err.message
                : 'Unable to retrieve uploaded image URL from Firebase Storage.'
            )
          );
        }
      }
    );
  });
}

export async function deleteStorageFile(storagePathOrUrl?: string): Promise<void> {
  if (!storagePathOrUrl || storagePathOrUrl.startsWith('data:')) return;
  try {
    const fileRef = ref(storage, storagePathOrUrl);
    await deleteObject(fileRef);
  } catch {
    // Ignore missing object cleanup errors
  }
}

// -------------------------------------------------------------
// SETTINGS (READ-ONLY FOR PUBLIC, ADMIN WRITE)
// -------------------------------------------------------------
export async function getStoreSettings(): Promise<StoreSettings> {
  const docSnap = await getDoc(doc(db, 'settings', 'general'));
  if (docSnap.exists()) {
    return { ...INITIAL_SETTINGS, ...docSnap.data() } as StoreSettings;
  }
  return INITIAL_SETTINGS;
}

export async function updateStoreSettings(
  settings: Partial<StoreSettings>
): Promise<void> {
  const path = 'settings/general';
  try {
    await setDoc(
      doc(db, 'settings', 'general'),
      {
        ...settings,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    await logAdminActivity(
      'UPDATE_SETTINGS',
      'Updated store configuration and policies'
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -------------------------------------------------------------
// CATEGORIES (READ-ONLY FOR PUBLIC, ADMIN WRITE)
// -------------------------------------------------------------
export async function getCategories(): Promise<CategoryItem[]> {
  const snap = await getDocs(collection(db, 'categories'));
  const categories: CategoryItem[] = [];
  snap.forEach((d) => {
    categories.push({ id: d.id, ...d.data() } as CategoryItem);
  });
  return categories.sort((a, b) => (a.order || 0) - (b.order || 0));
}

export async function saveCategory(category: CategoryItem): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    await setDoc(doc(db, 'categories', category.id), category, { merge: true });
    await logAdminActivity(
      'SAVE_CATEGORY',
      `Saved category: ${category.name} (${category.slug})`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;

  try {
    const allProducts = await getAllProductsAdmin();
    const assignedProducts = allProducts.filter(
      (p) => p.category === categoryId || p.subcategory === categoryId
    );

    if (assignedProducts.length > 0) {
      throw new Error(
        `Cannot delete category "${categoryId}": ${assignedProducts.length} product(s) are currently assigned to it. Please reassign or delete those products first.`
      );
    }

    await deleteDoc(doc(db, 'categories', categoryId));
    await logAdminActivity('DELETE_CATEGORY', `Deleted category: ${categoryId}`);
  } catch (error) {
    if (error instanceof Error && error.message.includes('Cannot delete category')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -------------------------------------------------------------
// PRODUCTS & APPROVAL WORKFLOW
// -------------------------------------------------------------

/**
 * Public storefront getter: uses constrained query matching Firestore rules
 * (`status == 'Approved' && isPublished == true`). Never seeds or scans hidden products.
 */
export async function getProducts(): Promise<Product[]> {
  const q = query(
    collection(db, 'products'),
    where('status', '==', 'Approved'),
    where('isPublished', '==', true)
  );
  const snap = await getDocs(q);
  const products: Product[] = [];
  snap.forEach((d) => {
    products.push({ ...d.data(), id: d.id } as Product);
  });
  return products.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/**
 * Admin getter: Retrieves ALL products across all statuses.
 */
export async function getAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const snap = await getDocs(collection(db, path));
    const products: Product[] = [];
    snap.forEach((d) => {
      products.push({ id: d.id, ...d.data() } as Product);
    });
    return products.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getProductById(productId: string): Promise<Product | null> {
  const snap = await getDoc(doc(db, 'products', productId));
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() } as Product;
  }
  return null;
}

export async function saveProduct(product: Product): Promise<void> {
  const path = `products/${product.id}`;

  const sanitizedImages = (product.images || []).slice(0, 4);
  const sanitizedPaths = (product.imageStoragePaths || []).slice(0, 4);
  const currentStatus = product.status || 'Draft';
  const isPublished = currentStatus === 'Approved' && Boolean(product.isPublished);

  const payload: Product = {
    ...product,
    images: sanitizedImages,
    imageStoragePaths: sanitizedPaths,
    status: currentStatus,
    isPublished,
    updatedAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'products', product.id), payload, { merge: true });
    await logAdminActivity(
      'SAVE_PRODUCT',
      `Saved product "${product.title}" [SKU: ${product.sku}] with status "${currentStatus}"`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function approveProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  const user = auth.currentUser;
  try {
    await updateDoc(doc(db, 'products', productId), {
      status: 'Approved',
      isPublished: true,
      approvedBy: user?.email || user?.uid || 'admin',
      approvedAt: new Date().toISOString(),
      rejectionNote: null,
      updatedAt: new Date().toISOString(),
    });
    await logAdminActivity('APPROVE_PRODUCT', `Approved & Published product: ${productId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function rejectProduct(productId: string, note: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      status: 'Rejected',
      isPublished: false,
      rejectionNote: note.trim() || 'Product does not meet atelier quality standards.',
      updatedAt: new Date().toISOString(),
    });
    await logAdminActivity(
      'REJECT_PRODUCT',
      `Rejected product ${productId}. Reason: ${note}`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setProductPublishStatus(
  productId: string,
  isPublished: boolean
): Promise<void> {
  const path = `products/${productId}`;
  try {
    const docSnap = await getDoc(doc(db, 'products', productId));
    if (!docSnap.exists()) throw new Error('Product not found.');

    const data = docSnap.data() as Product;
    if (isPublished && data.status !== 'Approved') {
      throw new Error('Only approved products can be published to the public storefront.');
    }

    await updateDoc(doc(db, 'products', productId), {
      isPublished,
      status: isPublished ? 'Approved' : 'Unpublished',
      updatedAt: new Date().toISOString(),
    });
    await logAdminActivity(
      isPublished ? 'PUBLISH_PRODUCT' : 'UNPUBLISH_PRODUCT',
      `${isPublished ? 'Published' : 'Unpublished'} product ${productId}`
    );
  } catch (error) {
    if (error instanceof Error && error.message.includes('Only approved products')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    const snap = await getDoc(doc(db, 'products', productId));
    if (snap.exists()) {
      const data = snap.data() as Product;
      if (data.imageStoragePaths && data.imageStoragePaths.length > 0) {
        for (const storagePath of data.imageStoragePaths) {
          await deleteStorageFile(storagePath);
        }
      }
    }

    await deleteDoc(doc(db, 'products', productId));
    await logAdminActivity('DELETE_PRODUCT', `Permanently deleted product: ${productId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -------------------------------------------------------------
// BANNERS (READ-ONLY FOR PUBLIC, ADMIN WRITE)
// -------------------------------------------------------------
export async function getBanners(): Promise<Banner[]> {
  const snap = await getDocs(collection(db, 'banners'));
  const banners: Banner[] = [];
  snap.forEach((d) => {
    banners.push({ id: d.id, ...d.data() } as Banner);
  });
  return banners.sort((a, b) => (a.order || 0) - (b.order || 0));
}

export async function saveBanner(banner: Banner): Promise<void> {
  const path = `banners/${banner.id}`;
  try {
    await setDoc(doc(db, 'banners', banner.id), banner, { merge: true });
    await logAdminActivity('SAVE_BANNER', `Saved hero banner: ${banner.title}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBanner(bannerId: string): Promise<void> {
  const path = `banners/${bannerId}`;
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
    await logAdminActivity('DELETE_BANNER', `Deleted hero banner: ${bannerId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -------------------------------------------------------------
// COUPONS (READ-ONLY FOR PUBLIC, ADMIN WRITE)
// -------------------------------------------------------------
export async function getCoupons(): Promise<Coupon[]> {
  const snap = await getDocs(collection(db, 'coupons'));
  const coupons: Coupon[] = [];
  snap.forEach((d) => {
    coupons.push({ id: d.id, ...d.data() } as Coupon);
  });
  return coupons;
}

export async function saveCoupon(coupon: Coupon): Promise<void> {
  const path = `coupons/${coupon.id}`;
  try {
    await setDoc(doc(db, 'coupons', coupon.id), coupon, { merge: true });
    await logAdminActivity(
      'SAVE_COUPON',
      `Saved coupon: ${coupon.code} (${coupon.discountValue}${
        coupon.discountType === 'percentage' ? '%' : ' PKR'
      })`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCoupon(couponId: string): Promise<void> {
  const path = `coupons/${couponId}`;
  try {
    await deleteDoc(doc(db, 'coupons', couponId));
    await logAdminActivity('DELETE_COUPON', `Deleted coupon: ${couponId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -------------------------------------------------------------
// ORDERS & CLOUD-FUNCTION BACKED ORDER MUTATIONS
// -------------------------------------------------------------
export async function getOrders(): Promise<Order[]> {
  const path = 'orders';
  try {
    const snap = await getDocs(collection(db, path));
    const orders: Order[] = [];
    snap.forEach((d) => {
      orders.push({ id: d.id, ...d.data() } as Order);
    });
    return orders.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getUserOrders(userId: string): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), where('userId', '==', userId));
    const snap = await getDocs(q);
    const orders: Order[] = [];
    snap.forEach((d) => {
      orders.push({ id: d.id, ...d.data() } as Order);
    });
    return orders.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getOrderById(orderId: string): Promise<Order | null> {
  const path = `orders/${orderId}`;
  try {
    const snap = await getDoc(doc(db, 'orders', orderId));
    if (snap.exists()) {
      return { id: snap.id, ...snap.data() } as Order;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface PlaceOrderInputPayload {
  idempotencyKey?: string;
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
  items: Array<{
    productId: string;
    quantity: number;
    selectedSize?: string;
    selectedColor?: string;
  }>;
  couponCode?: string;
  paymentMethod: PaymentMethod;
  notes?: string;
}

const NAFASAT_API_BASE_URL = 'https://nafasat-api.gaugehouse1998.workers.dev';

async function callNafasatApi<T>(
  user: User | null,
  path: string,
  payload: unknown
): Promise<T> {
  if (!user || !user.uid) {
    throw new Error('Customer authentication is required. Please sign in to continue.');
  }

  const idToken = await user.getIdToken();
  let response: Response;
  try {
    response = await fetch(`${NAFASAT_API_BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Nafasat secure server could not be reached. Please check your internet connection and try again.');
  }

  let result: { error?: string } & Record<string, unknown>;
  try {
    result = await response.json();
  } catch {
    throw new Error('Nafasat server returned an unreadable response. Please try again.');
  }

  if (!response.ok) {
    throw new Error(result.error || `Nafasat server request failed (${response.status}).`);
  }
  return result as unknown as T;
}

/**
 * Secure order placement through the Cloudflare Worker and Firestore REST API.
 * Product prices, stock, discounts, coupons and delivery are recalculated server-side.
 */
export async function createSecureOrder(
  orderInput: PlaceOrderInputPayload,
  user: User | null
): Promise<Order> {
  const result = await callNafasatApi<{ ok: boolean; order: Order }>(
    user,
    '/v1/orders',
    orderInput
  );
  return result.order;
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  trackingNumber?: string
): Promise<void> {
  await callNafasatApi<{ ok: boolean }>(
    auth.currentUser,
    '/v1/admin/orders/status',
    { orderId, status, trackingNumber }
  );
}

export async function cancelOrder(orderId: string, reason?: string): Promise<void> {
  await callNafasatApi<{ ok: boolean }>(
    auth.currentUser,
    '/v1/admin/orders/cancel',
    { orderId, reason }
  );
}

// -------------------------------------------------------------
// CUSTOMERS MANAGEMENT
// -------------------------------------------------------------
export async function getCustomersList(): Promise<CustomerSummary[]> {
  const path = 'users';
  try {
    const [usersSnap, ordersSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'orders')),
    ]);

    const ordersByUser: Record<string, { count: number; spent: number }> = {};
    ordersSnap.forEach((d) => {
      const order = d.data() as Order;
      if (order.userId) {
        if (!ordersByUser[order.userId]) {
          ordersByUser[order.userId] = { count: 0, spent: 0 };
        }
        ordersByUser[order.userId].count += 1;
        ordersByUser[order.userId].spent += order.total || 0;
      }
    });

    const customers: CustomerSummary[] = [];
    usersSnap.forEach((d) => {
      const u = d.data() as UserProfile;
      customers.push({
        uid: u.uid,
        email: u.email,
        displayName: u.displayName || 'Patron',
        phoneNumber: u.phoneNumber || 'N/A',
        totalOrders: ordersByUser[u.uid]?.count || 0,
        totalSpent: ordersByUser[u.uid]?.spent || 0,
        createdAt: u.createdAt || new Date().toISOString(),
      });
    });

    return customers;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// -------------------------------------------------------------
// REVIEWS (MODERATED: PENDING -> APPROVED / REJECTED)
// -------------------------------------------------------------
export async function getReviews(): Promise<Review[]> {
  const q = query(collection(db, 'reviews'), where('status', '==', 'approved'));
  const snap = await getDocs(q);
  const reviews: Review[] = [];
  snap.forEach((d) => {
    reviews.push({ id: d.id, ...d.data() } as Review);
  });
  return reviews.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getProductReviews(productId: string): Promise<Review[]> {
  const q = query(
    collection(db, 'reviews'),
    where('productId', '==', productId),
    where('status', '==', 'approved')
  );
  const snap = await getDocs(q);
  const reviews: Review[] = [];
  snap.forEach((d) => {
    reviews.push({ id: d.id, ...d.data() } as Review);
  });
  return reviews.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function getReviewsAdmin(): Promise<Review[]> {
  const path = 'reviews';
  try {
    const snap = await getDocs(collection(db, path));
    const reviews: Review[] = [];
    snap.forEach((d) => {
      const raw = d.data() as Partial<Review>;
      const status: ReviewStatus =
        raw.status || (raw.isApproved ? 'approved' : 'pending');
      reviews.push({
        id: d.id,
        productId: raw.productId || '',
        productName: raw.productName || '',
        userId: raw.userId || '',
        userName: raw.userName || 'Patron',
        rating: raw.rating || 5,
        comment: raw.comment || '',
        status,
        isApproved: status === 'approved',
        moderatedBy: raw.moderatedBy,
        moderatedAt: raw.moderatedAt,
        createdAt: raw.createdAt || new Date().toISOString(),
      });
    });
    return reviews.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addReview(review: {
  productId: string;
  productName: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
}): Promise<Review> {
  const user = auth.currentUser;
  if (!user || !user.uid) {
    throw new Error('Please sign in to submit a customer review.');
  }

  const reviewId = `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const path = `reviews/${reviewId}`;
  const fullReview: Review = {
    productId: review.productId,
    productName: review.productName,
    userId: user.uid,
    userName: review.userName.trim() || user.displayName || 'Nafasat Patron',
    rating: Math.max(1, Math.min(5, Math.round(review.rating))),
    comment: review.comment.trim().slice(0, 1500),
    status: 'pending',
    isApproved: false,
    id: reviewId,
    createdAt: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'reviews', reviewId), fullReview);
    return fullReview;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function moderateReview(
  reviewId: string,
  decision: ReviewStatus
): Promise<void> {
  await callNafasatApi<{ ok: boolean }>(
    auth.currentUser,
    '/v1/admin/reviews/moderate',
    { reviewId, decision }
  );
}

export async function deleteReview(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
    await logAdminActivity('DELETE_REVIEW', `Deleted review: ${reviewId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -------------------------------------------------------------
// WISHLISTS (PER-USER FIRESTORE SYNC)
// -------------------------------------------------------------
export async function getUserWishlist(uid: string): Promise<string[]> {
  const snap = await getDoc(doc(db, 'wishlists', uid));
  if (!snap.exists()) return [];
  const data = snap.data() as { productIds?: unknown };
  if (!Array.isArray(data?.productIds)) return [];
  return data.productIds.filter((id): id is string => typeof id === 'string');
}

export async function saveUserWishlist(
  uid: string,
  productIds: string[]
): Promise<void> {
  await setDoc(doc(db, 'wishlists', uid), {
    userId: uid,
    productIds: productIds.slice(0, 200),
    updatedAt: new Date().toISOString(),
  });
}

// -------------------------------------------------------------
// NEWSLETTER SUBSCRIBERS
// -------------------------------------------------------------
export async function subscribeNewsletter(email: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const subId = `sub-${cleanEmail.replace(/[^a-z0-9]/g, '_')}`;
  try {
    await setDoc(doc(db, 'subscribers', subId), {
      email: cleanEmail,
      subscribedAt: new Date().toISOString(),
    });
    return true;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    // Duplicate email triggers update denial since public visitors can only create new docs
    if (code === 'permission-denied') {
      return true;
    }
    console.error('Newsletter subscription error:', error);
    return false;
  }
}

export async function getSubscribers(): Promise<Subscriber[]> {
  const path = 'subscribers';
  try {
    const snap = await getDocs(collection(db, path));
    const list: Subscriber[] = [];
    snap.forEach((d) => {
      const data = d.data() as { email?: string; subscribedAt?: string };
      list.push({
        id: d.id,
        email: data.email || '',
        subscribedAt: data.subscribedAt || '',
      });
    });
    return list.sort(
      (a, b) =>
        new Date(b.subscribedAt).getTime() - new Date(a.subscribedAt).getTime()
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteSubscriber(subscriberId: string): Promise<void> {
  const path = `subscribers/${subscriberId}`;
  try {
    await deleteDoc(doc(db, 'subscribers', subscriberId));
    await logAdminActivity('DELETE_SUBSCRIBER', `Removed subscriber: ${subscriberId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -------------------------------------------------------------
// USER PROFILES
// -------------------------------------------------------------
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const uid = (profile.uid || auth.currentUser?.uid || '').trim();
  const path = `users/${uid}`;
  if (!uid) {
    throw new Error('Cannot save user profile without a valid user ID.');
  }

  const sanitized: Record<string, unknown> = {
    uid,
    email: String(profile.email ?? auth.currentUser?.email ?? '').trim().slice(0, 256),
    role: profile.role === 'admin' ? 'admin' : 'customer',
    updatedAt: new Date().toISOString(),
  };

  if (typeof profile.displayName === 'string') {
    sanitized.displayName = profile.displayName.trim().slice(0, 100);
  }
  if (typeof profile.phoneNumber === 'string') {
    sanitized.phoneNumber = profile.phoneNumber.trim().slice(0, 30);
  }
  if (Array.isArray(profile.addresses)) {
    sanitized.addresses = profile.addresses.slice(0, 50);
  }
  if (typeof profile.createdAt === 'string' && profile.createdAt.trim()) {
    sanitized.createdAt = profile.createdAt.trim().slice(0, 64);
  }

  try {
    await setDoc(doc(db, 'users', uid), sanitized, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -------------------------------------------------------------
// EXPLICIT IDEMPOTENT DEMO INITIALIZER (NEVER OVERWRITES LIVE DATA)
// -------------------------------------------------------------
export async function initializeMissingDemoRecords(): Promise<{
  createdCount: number;
  skippedCount: number;
}> {
  const entries: Array<{ col: string; id: string; data: unknown }> = [
    ...INITIAL_CATEGORIES.map((c) => ({ col: 'categories', id: c.id, data: c })),
    ...INITIAL_PRODUCTS.map((p) => ({ col: 'products', id: p.id, data: p })),
    ...INITIAL_BANNERS.map((b) => ({ col: 'banners', id: b.id, data: b })),
    ...INITIAL_COUPONS.map((cp) => ({ col: 'coupons', id: cp.id, data: cp })),
    ...INITIAL_REVIEWS.map((r) => ({ col: 'reviews', id: r.id, data: r })),
    { col: 'settings', id: 'general', data: INITIAL_SETTINGS },
  ];

  const existingSnaps = await Promise.all(
    entries.map((entry) => getDoc(doc(db, entry.col, entry.id)))
  );

  const batch = writeBatch(db);
  let createdCount = 0;
  let skippedCount = 0;

  entries.forEach((entry, idx) => {
    if (existingSnaps[idx].exists()) {
      skippedCount += 1;
    } else {
      batch.set(doc(db, entry.col, entry.id), entry.data as Record<string, unknown>);
      createdCount += 1;
    }
  });

  if (createdCount > 0) {
    await batch.commit();
    await logAdminActivity(
      'INITIALIZE_DEMO_DATA',
      `Initialized ${createdCount} missing demo record(s); preserved ${skippedCount} existing record(s).`
    );
  }

  return { createdCount, skippedCount };
}
