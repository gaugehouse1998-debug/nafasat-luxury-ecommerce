import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Tag,
  Image as ImageIcon,
  Users,
  Settings,
  Plus,
  Edit2,
  Trash2,
  AlertTriangle,
  Search,
  Printer,
  TrendingUp,
  Database,
  Eye,
  EyeOff,
  Upload,
  Lock,
  LogOut,
  History,
  Star,
  MessageSquare,
  Mail,
  ShieldCheck,
  Download,
} from 'lucide-react';
import {
  Product,
  CategoryItem,
  Banner,
  Coupon,
  StoreSettings,
  Order,
  OrderStatus,
  ProductCategory,
  ProductStatus,
  ActivityLog,
  Review,
  ReviewStatus,
  Subscriber,
  CustomerSummary,
} from '../../types';
import { formatPKR, formatDate } from '../../utils/format';
import {
  getAllProductsAdmin,
  saveProduct,
  deleteProduct,
  approveProduct,
  rejectProduct,
  setProductPublishStatus,
  getCategories,
  saveCategory,
  deleteCategory,
  getBanners,
  saveBanner,
  deleteBanner,
  getCoupons,
  saveCoupon,
  deleteCoupon,
  getOrders,
  updateOrderStatus,
  cancelOrder,
  getCustomersList,
  getStoreSettings,
  updateStoreSettings,
  initializeMissingDemoRecords,
  getActivityLogs,
  uploadImageFile,
  getReviewsAdmin,
  moderateReview,
  deleteReview,
  getSubscribers,
  deleteSubscriber,
} from '../../services/storeService';
import { useAuth } from '../../context/AuthContext';
import { isPreviewHost } from '../../utils/diagnostics';

interface AdminDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  onRefreshStore: () => void;
}

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => Promise<void> | void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  isOpen,
  onClose,
  onRefreshStore,
}) => {
  const {
    currentUser,
    userProfile,
    isAdmin,
    adminSignInWithEmail,
    changeAdminPassword,
    updateAdminProfile,
    requestAdminEmailChange,
    sendAdminVerificationEmail,
    refreshClaims,
    logout,
    sendResetEmail,
  } = useAuth();

  // Admin login form state
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [forgotMsg, setForgotMsg] = useState('');

  // Active Tab
  const [activeTab, setActiveTab] = useState<
    | 'overview'
    | 'products'
    | 'orders'
    | 'reviews'
    | 'subscribers'
    | 'categories'
    | 'banners'
    | 'coupons'
    | 'customers'
    | 'logs'
    | 'settings'
    | 'security'
  >('overview');

  // Datasets
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [sectionErrors, setSectionErrors] = useState<Record<string, string>>({});
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);

  // Security tab / Account Details and Password Change state
  const [adminProfileName, setAdminProfileName] = useState('');
  const [adminProfilePhone, setAdminProfilePhone] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [emailChangeSaving, setEmailChangeSaving] = useState(false);
  const [emailChangeError, setEmailChangeError] = useState('');
  const [emailChangeSuccess, setEmailChangeSuccess] = useState('');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showSecurityPwds, setShowSecurityPwds] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  // Modals & Editors state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [imageUploadProgress, setImageUploadProgress] = useState<number | null>(null);
  const [productPreview, setProductPreview] = useState<Product | null>(null);

  // Reject modal
  const [rejectingProduct, setRejectingProduct] = useState<Product | null>(null);
  const [rejectionNoteInput, setRejectionNoteInput] = useState('');

  // Category Modal
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newSubcatInput, setNewSubcatInput] = useState('');

  // Banner Modal
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);

  // Coupon Modal
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [isCouponModalOpen, setIsCouponModalOpen] = useState(false);

  // Order Details Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [newTrackingNumber, setNewTrackingNumber] = useState('');
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [showCancelOrderConfirm, setShowCancelOrderConfirm] = useState(false);

  // Filters
  const [productStatusFilter, setProductStatusFilter] = useState<string>('all');
  const [productSearch, setProductSearch] = useState<string>('');
  const [productCatFilter, setProductCatFilter] = useState<string>('all');

  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderSearch, setOrderSearch] = useState<string>('');
  const [customerSearch, setCustomerSearch] = useState<string>('');
  const [reviewStatusFilter, setReviewStatusFilter] = useState<string>('all');
  const [subscriberSearch, setSubscriberSearch] = useState<string>('');

  const loadAllAdminData = useCallback(async () => {
    setIsLoading(true);
    const requests: Array<[string, Promise<unknown>]> = [
      ['products', getAllProductsAdmin().then((value) => setProducts(value || []))],
      ['orders', getOrders().then((value) => setOrders(value || []))],
      ['categories', getCategories().then((value) => setCategories(value || []))],
      ['banners', getBanners().then((value) => setBanners(value || []))],
      ['coupons', getCoupons().then((value) => setCoupons(value || []))],
      ['customers', getCustomersList().then((value) => setCustomers(value || []))],
      ['reviews', getReviewsAdmin().then((value) => setReviews(value || []))],
      ['subscribers', getSubscribers().then((value) => setSubscribers(value || []))],
      ['settings', getStoreSettings().then((value) => setSettings(value || null))],
      ['logs', getActivityLogs().then((value) => setActivityLogs(value || []))],
    ];

    try {
      const results = await Promise.allSettled(requests.map(([, request]) => request));
      const nextErrors: Record<string, string> = {};
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          const reason = result.reason;
          const message = reason instanceof Error ? reason.message : 'This section could not be loaded.';
          nextErrors[requests[index][0]] = message.includes('Missing or insufficient permissions')
            ? 'Your administrator token or this collection’s Firestore rule does not permit this list request.'
            : message;
        }
      });
      setSectionErrors(nextErrors);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load administrative records.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    setAdminProfileName(userProfile?.displayName || currentUser.displayName || '');
    setAdminProfilePhone(userProfile?.phoneNumber || '');
  }, [currentUser?.uid, currentUser?.displayName, userProfile?.displayName, userProfile?.phoneNumber]);

  useEffect(() => {
    if (isOpen && isAdmin) {
      setActionMessage('');
      setErrorMessage('');
      setSectionErrors({});
      loadAllAdminData();
    } else if (!isAdmin) {
      setProducts([]);
      setOrders([]);
      setCategories([]);
      setBanners([]);
      setCoupons([]);
      setCustomers([]);
      setReviews([]);
      setSubscribers([]);
      setActivityLogs([]);
      setSettings(null);
      setSectionErrors({});
      setActiveTab('overview');
      setSelectedOrder(null);
      setEditingProduct(null);
      setIsProductModalOpen(false);
      setEditingCategory(null);
      setIsCategoryModalOpen(false);
      setEditingBanner(null);
      setIsBannerModalOpen(false);
      setEditingCoupon(null);
      setIsCouponModalOpen(false);
      setRejectingProduct(null);
      setProductPreview(null);
      setConfirmDialog(null);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdError('');
      setPwdSuccess('');
      setActionMessage('');
      setErrorMessage('');
    }
  }, [isOpen, isAdmin, loadAllAdminData]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmDialog) {
        setConfirmDialog(null);
      } else if (productPreview) {
        setProductPreview(null);
      } else if (selectedOrder) {
        setSelectedOrder(null);
      } else if (rejectingProduct) {
        setRejectingProduct(null);
      } else if (isProductModalOpen) {
        setIsProductModalOpen(false);
      } else if (isCategoryModalOpen) {
        setIsCategoryModalOpen(false);
      } else if (isBannerModalOpen) {
        setIsBannerModalOpen(false);
      } else if (isCouponModalOpen) {
        setIsCouponModalOpen(false);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [
    isOpen,
    confirmDialog,
    productPreview,
    selectedOrder,
    rejectingProduct,
    isProductModalOpen,
    isCategoryModalOpen,
    isBannerModalOpen,
    isCouponModalOpen,
    onClose,
  ]);

  if (!isOpen) return null;

  // -------------------------------------------------------------
  // ADMIN AUTHENTICATION
  // -------------------------------------------------------------
  const handleSaveAdminProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    setProfileSaving(true);
    try {
      await updateAdminProfile(adminProfileName, adminProfilePhone);
      setProfileSuccess('Administrator account details saved successfully.');
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : 'Unable to save administrator account details.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRequestAdminEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailChangeError('');
    setEmailChangeSuccess('');
    setEmailChangeSaving(true);
    try {
      await requestAdminEmailChange(emailCurrentPassword, newAdminEmail);
      setEmailCurrentPassword('');
      setNewAdminEmail('');
      setEmailChangeSuccess('Verification link sent to the new email address. The login email changes only after that link is confirmed.');
    } catch (err: unknown) {
      setEmailChangeError(err instanceof Error ? err.message : 'Unable to request the administrator email change.');
    } finally {
      setEmailChangeSaving(false);
    }
  };

  const handleSendAdminVerificationEmail = async () => {
    setAuthError('');
    setForgotMsg('');
    setAuthLoading(true);
    try {
      await sendAdminVerificationEmail();
      setForgotMsg('Verification email sent. Open the link in your inbox, then return here and refresh admin verification.');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Could not send the verification email.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setForgotMsg('');
    if (isPreviewHost()) {
      setAuthError(
        'Administrator sign-in is disabled on the GitHub Pages visual preview. Please sign in on the official Firebase Hosting storefront.'
      );
      return;
    }
    setAuthLoading(true);

    try {
      const isVerified = await adminSignInWithEmail(adminEmail, adminPassword);
      if (!isVerified) {
        setAuthError(
          'Access Denied: This account does not possess verified administrator credentials for Nafasat.'
        );
      } else {
        setAdminPassword('');
      }
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Invalid administrator email or password.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRefreshAdminClaims = async () => {
    setAuthError('');
    setForgotMsg('');
    setAuthLoading(true);
    try {
      const verified = await refreshClaims();
      if (!verified) {
        setAuthError(
          'Access Denied: Your refreshed Firebase ID token still lacks the verified administrator claim.'
        );
      }
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to refresh Firebase ID token.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminSignOut = async () => {
    setAdminPassword('');
    setAuthError('');
    setForgotMsg('');
    await logout();
  };

  const handleForgotPassword = async () => {
    if (!adminEmail.trim()) {
      setAuthError('Please enter your administrator email address first.');
      return;
    }
    setAuthError('');
    setForgotMsg('');
    try {
      await sendResetEmail(adminEmail);
      setForgotMsg('Password reset link sent to your administrator email.');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  // -------------------------------------------------------------
  // PRODUCT MANAGEMENT & IMAGE UPLOAD
  // -------------------------------------------------------------
  const handleOpenAddProduct = () => {
    setEditingProduct({
      id: `prod-${Date.now()}`,
      title: '',
      description: '',
      category: 'jewellery',
      subcategory: 'Rings',
      price: 15000,
      discountPrice: undefined,
      sku: `NF-${Math.floor(100 + Math.random() * 900)}`,
      stock: 10,
      images: [], // Up to 4 images
      imageStoragePaths: [],
      colors: ['Champagne Gold'],
      sizes: ['Standard'],
      specs: {},
      status: 'Draft',
      isPublished: false,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      rating: 5.0,
      reviewCount: 0,
      createdAt: new Date().toISOString(),
    });
    setIsProductModalOpen(true);
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !editingProduct) return;

    const currentImages = editingProduct.images || [];
    if (currentImages.length >= 4) {
      setErrorMessage(
        'Maximum 4 images allowed per product. Please remove an image before uploading another.'
      );
      return;
    }

    const remainingSlots = 4 - currentImages.length;
    const filesToUpload = Array.from(files).slice(0, remainingSlots);

    setImageUploadProgress(10);
    setErrorMessage('');
    try {
      const newUrls: string[] = [];
      const newPaths: string[] = [];

      for (let i = 0; i < filesToUpload.length; i++) {
        const file = filesToUpload[i];
        const res = await uploadImageFile(file, `products/${editingProduct.id}`, (p) => {
          setImageUploadProgress(Math.round(((i + p / 100) / filesToUpload.length) * 100));
        });
        newUrls.push(res.url);
        newPaths.push(res.storagePath);
      }

      setEditingProduct({
        ...editingProduct,
        images: [...currentImages, ...newUrls].slice(0, 4),
        imageStoragePaths: [...(editingProduct.imageStoragePaths || []), ...newPaths].slice(0, 4),
      });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setImageUploadProgress(null);
      e.target.value = '';
    }
  };

  const handleRemoveProductImage = (idxToRemove: number) => {
    if (!editingProduct) return;
    const updatedImages = editingProduct.images.filter((_, idx) => idx !== idxToRemove);
    const updatedPaths = (editingProduct.imageStoragePaths || []).filter(
      (_, idx) => idx !== idxToRemove
    );
    setEditingProduct({
      ...editingProduct,
      images: updatedImages,
      imageStoragePaths: updatedPaths,
    });
  };

  const handleMakeMainImage = (idx: number) => {
    if (!editingProduct || idx === 0) return;
    const images = [...editingProduct.images];
    const [selected] = images.splice(idx, 1);
    images.unshift(selected);

    const paths = [...(editingProduct.imageStoragePaths || [])];
    if (paths.length > idx) {
      const [selectedPath] = paths.splice(idx, 1);
      paths.unshift(selectedPath);
    }

    setEditingProduct({
      ...editingProduct,
      images,
      imageStoragePaths: paths,
    });
  };

  const handleReorderImage = (idx: number, direction: 'left' | 'right') => {
    if (!editingProduct) return;
    const newIdx = direction === 'left' ? idx - 1 : idx + 1;
    if (newIdx < 0 || newIdx >= editingProduct.images.length) return;

    const images = [...editingProduct.images];
    const temp = images[idx];
    images[idx] = images[newIdx];
    images[newIdx] = temp;

    const paths = [...(editingProduct.imageStoragePaths || [])];
    if (paths.length > Math.max(idx, newIdx)) {
      const tempPath = paths[idx];
      paths[idx] = paths[newIdx];
      paths[newIdx] = tempPath;
    }

    setEditingProduct({ ...editingProduct, images, imageStoragePaths: paths });
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.title.trim()) return;

    if (editingProduct.images.length === 0) {
      setErrorMessage('Please upload at least 1 product image.');
      return;
    }

    setBusyAction('save-product');
    setErrorMessage('');
    try {
      await saveProduct(editingProduct);
      const savedTitle = editingProduct.title;
      setIsProductModalOpen(false);
      setEditingProduct(null);
      await loadAllAdminData();
      onRefreshStore();
      setActionMessage(`Product "${savedTitle}" saved successfully.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleApproveProduct = async (productId: string) => {
    setBusyAction(`approve-${productId}`);
    setErrorMessage('');
    try {
      await approveProduct(productId);
      await loadAllAdminData();
      onRefreshStore();
      setActionMessage('Product approved and published to storefront.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to approve product.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingProduct) return;
    setBusyAction(`reject-${rejectingProduct.id}`);
    setErrorMessage('');
    try {
      const title = rejectingProduct.title;
      await rejectProduct(rejectingProduct.id, rejectionNoteInput);
      setRejectingProduct(null);
      setRejectionNoteInput('');
      await loadAllAdminData();
      onRefreshStore();
      setActionMessage(`Product "${title}" marked as Rejected.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to reject product.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleTogglePublish = async (productId: string, currentPublished: boolean) => {
    setBusyAction(`publish-${productId}`);
    setErrorMessage('');
    try {
      await setProductPublishStatus(productId, !currentPublished);
      await loadAllAdminData();
      onRefreshStore();
      setActionMessage(`Product ${!currentPublished ? 'Published' : 'Unpublished'}.`);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to change publish status.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteProduct = (id: string, title: string) => {
    setConfirmDialog({
      title: 'Delete Product',
      message: `Are you certain you wish to permanently delete "${title}"? Associated storage assets will be removed and this action cannot be undone.`,
      confirmLabel: 'Delete Product',
      variant: 'danger',
      onConfirm: async () => {
        setBusyAction(`delete-product-${id}`);
        setErrorMessage('');
        try {
          await deleteProduct(id);
          await loadAllAdminData();
          onRefreshStore();
          setActionMessage(`Product "${title}" deleted successfully.`);
        } catch (err: unknown) {
          setErrorMessage(err instanceof Error ? err.message : 'Failed to delete product.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  // -------------------------------------------------------------
  // CATEGORIES
  // -------------------------------------------------------------
  const handleOpenAddCategory = () => {
    setEditingCategory({
      id: `cat-${Date.now()}`,
      name: '',
      slug: 'jewellery',
      description: '',
      image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=900&q=80',
      subcategories: [],
      order: categories.length + 1,
    });
    setNewSubcatInput('');
    setIsCategoryModalOpen(true);
  };

  const handleCategoryImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingCategory) return;
    setErrorMessage('');
    try {
      const res = await uploadImageFile(file, 'categories');
      setEditingCategory({ ...editingCategory, image: res.url });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload category image.');
    }
  };

  const handleAddSubcat = () => {
    if (!newSubcatInput.trim() || !editingCategory) return;
    if (!editingCategory.subcategories.includes(newSubcatInput.trim())) {
      setEditingCategory({
        ...editingCategory,
        subcategories: [...editingCategory.subcategories, newSubcatInput.trim()],
      });
    }
    setNewSubcatInput('');
  };

  const handleRemoveSubcat = (subcat: string) => {
    if (!editingCategory) return;
    setEditingCategory({
      ...editingCategory,
      subcategories: editingCategory.subcategories.filter((s) => s !== subcat),
    });
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory || !editingCategory.name.trim()) return;
    setBusyAction('save-category');
    setErrorMessage('');
    try {
      await saveCategory(editingCategory);
      setIsCategoryModalOpen(false);
      setEditingCategory(null);
      await loadAllAdminData();
      onRefreshStore();
      setActionMessage('Category saved successfully.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteCategory = (cat: CategoryItem) => {
    setConfirmDialog({
      title: 'Delete Category',
      message: `Are you sure you want to delete category "${cat.name}"?`,
      confirmLabel: 'Delete Category',
      variant: 'danger',
      onConfirm: async () => {
        setBusyAction(`delete-cat-${cat.id}`);
        setErrorMessage('');
        try {
          await deleteCategory(cat.id);
          await loadAllAdminData();
          onRefreshStore();
          setActionMessage(`Category "${cat.name}" deleted.`);
        } catch (err: unknown) {
          setErrorMessage(err instanceof Error ? err.message : 'Cannot delete category.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  // -------------------------------------------------------------
  // BANNERS
  // -------------------------------------------------------------
  const handleOpenAddBanner = () => {
    setEditingBanner({
      id: `banner-${Date.now()}`,
      title: 'New Luxury Campaign',
      subtitle: 'Artisanal heirloom creations curated for Pakistani couture.',
      imageUrl: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1600&q=80',
      buttonText: 'Explore Collection',
      buttonLink: '#jewellery',
      badge: 'Festive Atelier 2026',
      order: (banners.length || 0) + 1,
      isActive: true,
    });
    setIsBannerModalOpen(true);
  };

  const handleBannerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingBanner) return;
    setErrorMessage('');
    try {
      const res = await uploadImageFile(file, 'banners');
      setEditingBanner({ ...editingBanner, imageUrl: res.url });
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload banner image.');
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBanner || !editingBanner.title.trim()) return;
    setBusyAction('save-banner');
    setErrorMessage('');
    try {
      await saveBanner(editingBanner);
      setIsBannerModalOpen(false);
      setEditingBanner(null);
      await loadAllAdminData();
      onRefreshStore();
      setActionMessage('Banner saved.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save banner.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteBanner = (id: string) => {
    setConfirmDialog({
      title: 'Delete Hero Banner',
      message: 'Permanently delete this hero banner slide?',
      confirmLabel: 'Delete Banner',
      variant: 'danger',
      onConfirm: async () => {
        setBusyAction(`delete-banner-${id}`);
        setErrorMessage('');
        try {
          await deleteBanner(id);
          await loadAllAdminData();
          onRefreshStore();
          setActionMessage('Banner slide removed.');
        } catch (err: unknown) {
          setErrorMessage(err instanceof Error ? err.message : 'Failed to delete banner.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  // -------------------------------------------------------------
  // COUPONS
  // -------------------------------------------------------------
  const handleOpenAddCoupon = () => {
    setEditingCoupon({
      id: `coupon-${Date.now()}`,
      code: 'LUXURY10',
      discountType: 'percentage',
      discountValue: 10,
      minOrderAmount: 5000,
      expiryDate: '2026-12-31',
      isActive: true,
    });
    setIsCouponModalOpen(true);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoupon || !editingCoupon.code.trim()) return;
    setBusyAction('save-coupon');
    setErrorMessage('');
    try {
      await saveCoupon({
        ...editingCoupon,
        code: editingCoupon.code.trim().toUpperCase(),
      });
      setIsCouponModalOpen(false);
      setEditingCoupon(null);
      await loadAllAdminData();
      setActionMessage('Coupon voucher saved.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save coupon.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteCoupon = (id: string, code: string) => {
    setConfirmDialog({
      title: 'Delete Voucher',
      message: `Delete coupon voucher "${code}"?`,
      confirmLabel: 'Delete Voucher',
      variant: 'danger',
      onConfirm: async () => {
        setBusyAction(`delete-coupon-${id}`);
        setErrorMessage('');
        try {
          await deleteCoupon(id);
          await loadAllAdminData();
          setActionMessage(`Voucher "${code}" deleted.`);
        } catch (err: unknown) {
          setErrorMessage(err instanceof Error ? err.message : 'Failed to delete coupon.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  // -------------------------------------------------------------
  // ORDERS
  // -------------------------------------------------------------
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    setBusyAction(`order-${orderId}`);
    setErrorMessage('');
    try {
      await updateOrderStatus(orderId, status, newTrackingNumber || undefined);
      await loadAllAdminData();
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder({
          ...selectedOrder,
          status,
          trackingNumber: newTrackingNumber || selectedOrder.trackingNumber,
        });
      }
      setActionMessage(`Order #${orderId} marked as ${status}.`);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to update order status.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelOrder = async () => {
    if (!selectedOrder) return;
    setBusyAction(`cancel-order-${selectedOrder.id}`);
    setErrorMessage('');
    try {
      await cancelOrder(selectedOrder.id, cancelReasonInput);
      setShowCancelOrderConfirm(false);
      setSelectedOrder(null);
      setCancelReasonInput('');
      await loadAllAdminData();
      onRefreshStore();
      setActionMessage('Order cancelled and inventory stock safely restored.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to cancel order.');
    } finally {
      setBusyAction(null);
    }
  };

  // -------------------------------------------------------------
  // REVIEWS MODERATION
  // -------------------------------------------------------------
  const handleModerateReview = async (reviewId: string, decision: ReviewStatus) => {
    setBusyAction(`review-${reviewId}`);
    setErrorMessage('');
    try {
      await moderateReview(reviewId, decision);
      await loadAllAdminData();
      onRefreshStore();
      setActionMessage(`Review ${decision === 'approved' ? 'approved and published' : 'rejected'}.`);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to moderate review.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteReview = (reviewId: string) => {
    setConfirmDialog({
      title: 'Delete Review',
      message: 'Permanently delete this customer review?',
      confirmLabel: 'Delete Review',
      variant: 'danger',
      onConfirm: async () => {
        setBusyAction(`delete-review-${reviewId}`);
        setErrorMessage('');
        try {
          await deleteReview(reviewId);
          await loadAllAdminData();
          onRefreshStore();
          setActionMessage('Review removed permanently.');
        } catch (err: unknown) {
          setErrorMessage(err instanceof Error ? err.message : 'Failed to delete review.');
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  // -------------------------------------------------------------
  // SUBSCRIBERS
  // -------------------------------------------------------------
  const handleDeleteSubscriber = (sub: Subscriber) => {
    setConfirmDialog({
      title: 'Remove Subscriber',
      message: `Remove "${sub.email}" from the atelier newsletter list?`,
      confirmLabel: 'Remove Subscriber',
      variant: 'danger',
      onConfirm: async () => {
        setBusyAction(`delete-sub-${sub.id}`);
        setErrorMessage('');
        try {
          await deleteSubscriber(sub.id);
          await loadAllAdminData();
          setActionMessage(`Subscriber "${sub.email}" removed.`);
        } catch (err: unknown) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Failed to remove subscriber.'
          );
        } finally {
          setBusyAction(null);
        }
      },
    });
  };

  const handleExportSubscribersCsv = () => {
    if (subscribers.length === 0) return;
    const rows = [
      'email,subscribedAt',
      ...subscribers.map((s) => `"${s.email.replace(/"/g, '""')}","${s.subscribedAt}"`),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `nafasat-subscribers-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // -------------------------------------------------------------
  // SETTINGS & ADMIN PASSWORD CHANGE
  // -------------------------------------------------------------
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setBusyAction('save-settings');
    setErrorMessage('');
    try {
      await updateStoreSettings(settings);
      onRefreshStore();
      setActionMessage('Store configurations and policies updated.');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update settings.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');

    if (!currentPwd) {
      setPwdError('Please enter your current password.');
      return;
    }
    if (newPwd.length < 12) {
      setPwdError('New password must be at least 12 characters long.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('New password and confirmation do not match.');
      return;
    }

    setPwdSaving(true);
    try {
      await changeAdminPassword(currentPwd, newPwd);
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      setPwdSuccess('Administrator password updated securely.');
    } catch (err: unknown) {
      setPwdError(
        err instanceof Error
          ? err.message
          : 'Failed to update password. Verify your current password and try again.'
      );
    } finally {
      setPwdSaving(false);
    }
  };

  // -------------------------------------------------------------
  // NON-DESTRUCTIVE INITIALIZE DEMO DATA
  // -------------------------------------------------------------
  const handleInitializeDemoData = () => {
    setConfirmDialog({
      title: 'Initialize Missing Demo Data',
      message:
        'This adds any missing demo products, categories, banners, coupons, reviews, and default settings into Firestore without overwriting existing records. Continue?',
      confirmLabel: 'Initialize Demo Data',
      variant: 'primary',
      onConfirm: async () => {
        setIsLoading(true);
        setErrorMessage('');
        try {
          const result = await initializeMissingDemoRecords();
          await loadAllAdminData();
          onRefreshStore();
          setActionMessage(
            `Initialized ${result.createdCount} missing demo record(s); preserved ${result.skippedCount} existing record(s).`
          );
        } catch (err: unknown) {
          setErrorMessage(
            err instanceof Error ? err.message : 'Could not initialize demo data.'
          );
        } finally {
          setIsLoading(false);
        }
      },
    });
  };

  // Metrics
  const activeOrders = orders.filter((order) => !['Cancelled', 'Returned'].includes(order.status));
  const totalSales = activeOrders.reduce((sum, order) => sum + (order.total || 0), 0);
  const pendingOrdersCount = orders.filter((o) => o.status === 'Pending').length;
  const deliveredOrdersCount = orders.filter((o) => o.status === 'Delivered').length;
  const lowStockProducts = products.filter((p) => p.stock <= 5);
  const pendingApprovalCount = products.filter((p) => p.status === 'Pending Approval').length;
  const publishedProductsCount = products.filter(
    (p) => p.status === 'Approved' && p.isPublished
  ).length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'pending').length;

  const filteredProducts = products.filter((p) => {
    const matchesCat = productCatFilter === 'all' || p.category === productCatFilter;
    const matchesStatus =
      productStatusFilter === 'all' ||
      (productStatusFilter === 'Published' && p.status === 'Approved' && p.isPublished) ||
      (productStatusFilter === 'Unpublished' && (!p.isPublished || p.status === 'Unpublished')) ||
      p.status === productStatusFilter;
    const matchesSearch =
      !productSearch.trim() ||
      p.title.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.sku.toLowerCase().includes(productSearch.toLowerCase());
    return matchesCat && matchesStatus && matchesSearch;
  });

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = orderStatusFilter === 'all' || o.status === orderStatusFilter;
    const matchesSearch =
      !orderSearch.trim() ||
      o.orderNumber.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.customer.fullName.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.customer.phone.includes(orderSearch);
    return matchesStatus && matchesSearch;
  });

  const filteredCustomers = customers.filter(
    (c) =>
      !customerSearch.trim() ||
      c.displayName.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.email.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.phoneNumber.includes(customerSearch)
  );

  const filteredReviews = reviews.filter(
    (r) => reviewStatusFilter === 'all' || r.status === reviewStatusFilter
  );

  const filteredSubscribers = subscribers.filter(
    (s) =>
      !subscriberSearch.trim() ||
      s.email.toLowerCase().includes(subscriberSearch.toLowerCase())
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Nafasat Administrator Portal"
      className="fixed inset-0 z-50 bg-[#24211F]/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 overflow-hidden animate-in fade-in duration-200"
    >
      <div className="w-full max-w-7xl h-[95vh] bg-[#FAF8F3] border border-[#E8E1D8] shadow-2xl flex flex-col overflow-hidden relative">
        {/* Top Header */}
        <div className="bg-[#24211F] text-[#FAF8F3] px-6 py-4 flex items-center justify-between border-b border-[#C5A46D]/40 shrink-0">
          <div className="flex items-center gap-3">
            <LayoutDashboard className="w-5 h-5 text-[#C5A46D]" />
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-bold tracking-widest text-white">
                NAFASAT ATELIER COMMAND CENTER
              </h2>
              <div className="text-[10px] uppercase tracking-widest text-[#C5A46D]">
                Official Administrator Governance
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && !import.meta.env.PROD && (
              <>
                <button
                  type="button"
                  onClick={handleInitializeDemoData}
                  disabled={isLoading}
                  className="px-3 py-1.5 bg-[#FAF8F3]/10 hover:bg-[#C5A46D] text-white text-xs font-semibold uppercase tracking-wider rounded border border-[#C5A46D]/50 flex items-center gap-1.5 transition disabled:opacity-50"
                  title="Development-only utility; hidden in production builds"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Initialize Demo Data</span>
                </button>

                <button
                  type="button"
                  onClick={handleAdminSignOut}
                  className="px-3 py-1.5 bg-rose-900/60 hover:bg-rose-800 text-white text-xs font-semibold uppercase tracking-wider rounded border border-rose-500/40 flex items-center gap-1.5 transition"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign Out Admin</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-stone-400 hover:text-white transition"
              aria-label="Close Admin"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* =========================================================
            ADMIN AUTHENTICATION VIEW (EMAIL / PASSWORD ONLY)
            ========================================================= */}
        {!isAdmin ? (
          <div className="flex-1 flex items-center justify-center p-6 bg-[#FAF8F3]">
            <div className="bg-white p-8 max-w-md w-full border border-[#E8E1D8] shadow-2xl space-y-6">
              <div className="w-14 h-14 bg-[#F3EEE7] border border-[#C5A46D]/40 text-[#C5A46D] rounded-full flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>

              <div className="text-center">
                <div className="text-[10px] uppercase tracking-[0.3em] font-semibold text-[#C5A46D] mb-1">
                  Restricted Access
                </div>
                <h3 className="font-serif text-2xl font-bold text-[#24211F]">
                  Administrator Authentication
                </h3>
                <p className="text-xs text-[#77716A] mt-1">
                  Access is exclusively granted to authorized Nafasat executives via email & password.
                </p>
              </div>

              {currentUser && (
                <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8] text-xs space-y-2">
                  <div className="text-[#24211F]">
                    Signed in as <strong>{currentUser.email || currentUser.uid}</strong> (no active admin claim on current token).
                  </div>
                  {currentUser.uid === 'dTbz2YCJyuVKfvQ7qCoYsjZLPDi2' && currentUser.email?.toLowerCase() === 'parusahsan1@gmail.com' && (
                    <div className="rounded border border-[#C5A46D]/50 bg-white p-3 space-y-2">
                      <div className="font-semibold text-[#24211F]">Nafasat administrator account verification</div>
                      <div className="text-[#77716A]">Email verification: {currentUser.emailVerified ? 'Verified' : 'Not verified yet'}.</div>
                      {!currentUser.emailVerified && (
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={handleSendAdminVerificationEmail}
                          className="px-2.5 py-1.5 bg-[#C5A46D] text-[#24211F] text-[11px] font-semibold hover:bg-[#b28f57] transition disabled:opacity-50"
                        >
                          Send Email Verification Link
                        </button>
                      )}
                      <p className="text-[10px] text-[#77716A]">Administrator privileges are granted by the server only after this exact account’s email is verified.</p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={handleRefreshAdminClaims}
                      className="px-2.5 py-1 bg-[#24211F] text-white text-[11px] font-semibold hover:bg-[#C5A46D] transition disabled:opacity-50"
                    >
                      Refresh Admin Verification
                    </button>
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={handleAdminSignOut}
                      className="px-2.5 py-1 border border-[#E8E1D8] bg-white text-[#24211F] text-[11px] font-semibold hover:bg-[#F3EEE7] transition"
                    >
                      Sign Out Session
                    </button>
                  </div>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="p-3 bg-rose-50 border border-rose-300 text-rose-700 text-xs"
                >
                  {authError}
                </div>
              )}

              {forgotMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs">
                  {forgotMsg}
                </div>
              )}

              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                    Administrator Email Address
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="admin@nafasat.pk"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#24211F]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-[10px] text-[#C5A46D] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="••••••••"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="w-full p-2.5 pr-10 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-[#77716A] hover:text-[#24211F]"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C5A46D] transition flex items-center justify-center gap-2 shadow disabled:opacity-50"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{authLoading ? 'Verifying Credentials...' : 'Sign In as Administrator'}</span>
                </button>
              </form>

              <div className="text-[11px] text-[#77716A] text-center pt-2 border-t border-[#FAF8F3]">
                Zero public registration • Strictly authenticated by Firebase Security Rules.
              </div>
            </div>
          </div>
        ) : (
          /* =========================================================
             AUTHENTICATED ADMIN PANEL
             ========================================================= */
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            {/* Sidebar Navigation */}
            <div className="w-full md:w-64 bg-white border-r border-[#E8E1D8] p-4 flex md:flex-col gap-1 overflow-x-auto md:overflow-y-auto shrink-0">
              <button
                onClick={() => setActiveTab('overview')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'overview'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <TrendingUp className="w-4 h-4 text-[#C5A46D]" />
                <span>Overview</span>
              </button>

              <button
                onClick={() => setActiveTab('orders')}
                className={`flex items-center justify-between px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'orders'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="w-4 h-4 text-[#C5A46D]" />
                  <span>Orders</span>
                </div>
                {pendingOrdersCount > 0 && (
                  <span className="px-1.5 py-0.5 bg-amber-500 text-white text-[10px] font-bold rounded-full">
                    {pendingOrdersCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('products')}
                className={`flex items-center justify-between px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'products'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Package className="w-4 h-4 text-[#C5A46D]" />
                  <span>Products</span>
                </div>
                {pendingApprovalCount > 0 ? (
                  <span className="px-1.5 py-0.5 bg-rose-500 text-white text-[10px] font-bold rounded-full">
                    {pendingApprovalCount}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#A49F98]">{products.length}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('reviews')}
                className={`flex items-center justify-between px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'reviews'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <MessageSquare className="w-4 h-4 text-[#C5A46D]" />
                  <span>Reviews</span>
                </div>
                {pendingReviewsCount > 0 ? (
                  <span className="px-1.5 py-0.5 bg-amber-500 text-white text-[10px] font-bold rounded-full">
                    {pendingReviewsCount}
                  </span>
                ) : (
                  <span className="text-[11px] text-[#A49F98]">{reviews.length}</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('subscribers')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'subscribers'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <Mail className="w-4 h-4 text-[#C5A46D]" />
                <span>Subscribers ({subscribers.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('categories')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'categories'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <Tag className="w-4 h-4 text-[#C5A46D]" />
                <span>Categories</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('banners')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'banners'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <ImageIcon className="w-4 h-4 text-[#C5A46D]" />
                <span>Banners ({banners.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('coupons')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'coupons'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <Tag className="w-4 h-4 text-[#C5A46D]" />
                <span>Vouchers ({coupons.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('customers')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'customers'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <Users className="w-4 h-4 text-[#C5A46D]" />
                <span>Patrons ({customers.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('logs')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'logs'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <History className="w-4 h-4 text-[#C5A46D]" />
                <span>Activity Audit</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'settings'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <Settings className="w-4 h-4 text-[#C5A46D]" />
                <span>Store Settings</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs uppercase tracking-wider font-semibold transition text-left rounded ${
                  activeTab === 'security'
                    ? 'bg-[#24211F] text-white'
                    : 'text-[#77716A] hover:bg-[#FAF8F3] hover:text-[#24211F]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-[#C5A46D]" />
                <span>Security</span>
              </button>
            </div>

            {/* Content Area */}
            <div className="flex-1 p-6 overflow-y-auto bg-[#FAF8F3]">
              {actionMessage && (
                <div className="mb-4 p-3 bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-semibold rounded flex items-center justify-between">
                  <span>{actionMessage}</span>
                  <button onClick={() => setActionMessage('')}>×</button>
                </div>
              )}

              {errorMessage && (
                <div className="mb-4 p-3 bg-rose-100 border border-rose-300 text-rose-800 text-xs font-semibold rounded flex items-center justify-between">
                  <span>{errorMessage}</span>
                  <button onClick={() => setErrorMessage('')}>×</button>
                </div>
              )}
              {sectionErrors[activeTab] && (
                <div role="alert" className="mb-4 p-3 bg-amber-50 border border-amber-300 text-amber-900 text-xs rounded">
                  {sectionErrors[activeTab]}
                </div>
              )}

              {/* OVERVIEW TAB */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Notifications Bar */}
                  {(pendingApprovalCount > 0 || lowStockProducts.length > 0 || pendingOrdersCount > 0) && (
                    <div className="p-4 bg-white border border-[#E8E1D8] shadow-sm space-y-2">
                      <div className="font-serif text-sm font-semibold text-[#24211F] flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span>Action Required in Atelier</span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs">
                        {pendingApprovalCount > 0 && (
                          <button
                            onClick={() => {
                              setActiveTab('products');
                              setProductStatusFilter('Pending Approval');
                            }}
                            className="px-3 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded font-medium hover:bg-rose-100"
                          >
                            {pendingApprovalCount} product(s) awaiting approval
                          </button>
                        )}
                        {pendingOrdersCount > 0 && (
                          <button
                            onClick={() => {
                              setActiveTab('orders');
                              setOrderStatusFilter('Pending');
                            }}
                            className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded font-medium hover:bg-amber-100"
                          >
                            {pendingOrdersCount} order(s) awaiting dispatch
                          </button>
                        )}
                        {lowStockProducts.length > 0 && (
                          <span className="px-3 py-1 bg-stone-100 text-stone-800 border rounded font-medium">
                            {lowStockProducts.length} product(s) low on stock (&le;5)
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-5 bg-white border border-[#E8E1D8] shadow-sm">
                      <div className="text-[10px] uppercase tracking-wider text-[#77716A] font-semibold">
                        Active Order Value
                      </div>
                      <div className="font-serif text-2xl font-bold text-[#24211F] mt-1">
                        {formatPKR(totalSales)}
                      </div>
                      <div className="text-[11px] text-emerald-700 mt-1">
                        Excludes cancelled/returned orders; payments are not reconciled
                      </div>
                    </div>

                    <div className="p-5 bg-white border border-[#E8E1D8] shadow-sm">
                      <div className="text-[10px] uppercase tracking-wider text-[#77716A] font-semibold">
                        Total Orders
                      </div>
                      <div className="font-serif text-2xl font-bold text-[#24211F] mt-1">
                        {orders.length}
                      </div>
                      <div className="text-[11px] text-amber-700 mt-1">
                        {pendingOrdersCount} pending / {deliveredOrdersCount} delivered
                      </div>
                    </div>

                    <div className="p-5 bg-white border border-[#E8E1D8] shadow-sm">
                      <div className="text-[10px] uppercase tracking-wider text-[#77716A] font-semibold">
                        Catalogue Products
                      </div>
                      <div className="font-serif text-2xl font-bold text-[#24211F] mt-1">
                        {publishedProductsCount} / {products.length}
                      </div>
                      <div className="text-[11px] text-emerald-700 mt-1">
                        Approved & Published on Storefront
                      </div>
                    </div>

                    <div className="p-5 bg-white border border-[#E8E1D8] shadow-sm">
                      <div className="text-[10px] uppercase tracking-wider text-[#77716A] font-semibold">
                        Registered Patrons
                      </div>
                      <div className="font-serif text-2xl font-bold text-[#24211F] mt-1">
                        {customers.length}
                      </div>
                      <div className="text-[11px] text-[#77716A] mt-1">
                        Authenticated customer accounts
                      </div>
                    </div>
                  </div>

                  {/* Recent Orders Overview */}
                  <div className="bg-white p-6 border border-[#E8E1D8] shadow-sm">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-serif text-base font-bold text-[#24211F]">
                        Recent Customer Orders
                      </h3>
                      <button
                        onClick={() => setActiveTab('orders')}
                        className="text-xs text-[#C5A46D] font-semibold hover:underline"
                      >
                        View All Orders →
                      </button>
                    </div>

                    {orders.length === 0 ? (
                      <p className="text-xs text-[#77716A]">No customer orders recorded yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#FAF8F3] border-b text-[#77716A]">
                              <th className="p-2.5">Order</th>
                              <th className="p-2.5">Patron</th>
                              <th className="p-2.5">City</th>
                              <th className="p-2.5">Total</th>
                              <th className="p-2.5">Payment</th>
                              <th className="p-2.5">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E8E1D8]">
                            {orders.slice(0, 5).map((ord) => (
                              <tr key={ord.id} className="hover:bg-[#FAF8F3]">
                                <td className="p-2.5 font-mono font-medium">#{ord.orderNumber}</td>
                                <td className="p-2.5">{ord.customer.fullName}</td>
                                <td className="p-2.5">{ord.shippingAddress.city}</td>
                                <td className="p-2.5 font-semibold">{formatPKR(ord.total)}</td>
                                <td className="p-2.5 uppercase text-[10px] font-medium">{ord.paymentMethod}</td>
                                <td className="p-2.5">
                                  <span className="px-2 py-0.5 text-[10px] font-semibold bg-stone-100 rounded">
                                    {ord.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PRODUCTS TAB */}
              {activeTab === 'products' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-4 h-4 text-[#77716A] absolute left-3 top-2.5" />
                        <input
                          type="text"
                          placeholder="Search title, SKU..."
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          className="pl-9 pr-3 py-1.5 text-xs bg-white border border-[#E8E1D8] w-52"
                        />
                      </div>
                      <select
                        value={productCatFilter}
                        onChange={(e) => setProductCatFilter(e.target.value)}
                        className="py-1.5 px-3 text-xs bg-white border border-[#E8E1D8]"
                      >
                        <option value="all">All Categories</option>
                        <option value="jewellery">Jewellery</option>
                        <option value="skincare">Skincare</option>
                        <option value="clothing">Clothing</option>
                      </select>
                      <select
                        value={productStatusFilter}
                        onChange={(e) => setProductStatusFilter(e.target.value)}
                        className="py-1.5 px-3 text-xs bg-white border border-[#E8E1D8] font-medium"
                      >
                        <option value="all">All Statuses</option>
                        <option value="Published">Published to Store</option>
                        <option value="Pending Approval">Pending Approval</option>
                        <option value="Approved">Approved</option>
                        <option value="Draft">Draft</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Unpublished">Unpublished</option>
                      </select>
                    </div>

                    <button
                      onClick={handleOpenAddProduct}
                      className="px-4 py-2 bg-[#24211F] text-white text-xs uppercase font-semibold tracking-wider hover:bg-[#C5A46D] transition flex items-center gap-1.5 shadow"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Product (Max 4 Images)</span>
                    </button>
                  </div>

                  {/* Products Table */}
                  <div className="bg-white border border-[#E8E1D8] shadow-sm overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F3EEE7] border-b text-[#77716A]">
                          <th className="p-3">Product</th>
                          <th className="p-3">Category</th>
                          <th className="p-3">Price</th>
                          <th className="p-3">Stock</th>
                          <th className="p-3">Images</th>
                          <th className="p-3">Approval Status</th>
                          <th className="p-3">Storefront</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E1D8]">
                        {filteredProducts.map((p) => (
                          <tr key={p.id} className="hover:bg-[#FAF8F3]">
                            <td className="p-3 flex items-center gap-3">
                              <img
                                src={p.images[0] || 'https://via.placeholder.com/80?text=No+Image'}
                                alt={p.title}
                                className="w-10 h-12 object-cover border"
                              />
                              <div>
                                <div className="font-serif font-medium text-[#24211F] line-clamp-1 max-w-xs">
                                  {p.title}
                                </div>
                                <span className="font-mono text-[10px] text-[#A49F98]">SKU: {p.sku}</span>
                              </div>
                            </td>
                            <td className="p-3 uppercase text-[11px]">
                              {p.category} / {p.subcategory}
                            </td>
                            <td className="p-3 font-semibold">
                              {formatPKR(p.discountPrice ?? p.price)}
                              {p.discountPrice && (
                                <span className="text-[10px] text-[#77716A] line-through ml-1 block">
                                  {formatPKR(p.price)}
                                </span>
                              )}
                            </td>
                            <td className="p-3">
                              <span
                                className={`font-semibold ${
                                  p.stock <= 5 ? 'text-rose-600' : 'text-emerald-700'
                                }`}
                              >
                                {p.stock} in stock
                              </span>
                            </td>
                            <td className="p-3 font-medium text-[11px]">
                              {p.images.length}/4
                            </td>
                            <td className="p-3">
                              <span
                                className={`px-2 py-0.5 text-[10px] font-semibold rounded uppercase ${
                                  p.status === 'Approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : p.status === 'Pending Approval'
                                    ? 'bg-amber-100 text-amber-800'
                                    : p.status === 'Rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-stone-100 text-stone-700'
                                }`}
                              >
                                {p.status || 'Draft'}
                              </span>
                              {p.rejectionNote && (
                                <div className="text-[10px] text-rose-600 mt-0.5 line-clamp-1" title={p.rejectionNote}>
                                  Reason: {p.rejectionNote}
                                </div>
                              )}
                            </td>
                            <td className="p-3">
                              <button
                                onClick={() => handleTogglePublish(p.id, p.isPublished)}
                                disabled={p.status !== 'Approved'}
                                className={`px-2 py-0.5 text-[10px] font-semibold rounded transition ${
                                  p.isPublished
                                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    : p.status === 'Approved'
                                    ? 'bg-stone-200 text-stone-700 hover:bg-stone-300'
                                    : 'bg-stone-100 text-stone-400 cursor-not-allowed'
                                }`}
                                title={p.status !== 'Approved' ? 'Must be approved to publish' : ''}
                              >
                                {p.isPublished ? 'Live' : 'Hidden'}
                              </button>
                            </td>
                            <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                              {/* Approve Button */}
                              {p.status !== 'Approved' && (
                                <button
                                  onClick={() => handleApproveProduct(p.id)}
                                  className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-semibold uppercase rounded"
                                  title="Approve & Publish"
                                >
                                  Approve
                                </button>
                              )}

                              {/* Reject Button */}
                              {p.status !== 'Rejected' && (
                                <button
                                  onClick={() => {
                                    setRejectingProduct(p);
                                    setRejectionNoteInput('');
                                  }}
                                  className="px-2 py-1 bg-rose-100 hover:bg-rose-200 text-rose-800 text-[10px] font-semibold uppercase rounded"
                                  title="Reject with Note"
                                >
                                  Reject
                                </button>
                              )}

                              {/* Preview */}
                              <button
                                onClick={() => setProductPreview(p)}
                                className="p-1 text-[#77716A] hover:text-[#24211F]"
                                title="Preview Customer View"
                              >
                                <Eye className="w-4 h-4" />
                              </button>

                              {/* Edit */}
                              <button
                                onClick={() => {
                                  setEditingProduct(p);
                                  setIsProductModalOpen(true);
                                }}
                                className="p-1 text-[#77716A] hover:text-[#C5A46D]"
                                title="Edit Product"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>

                              {/* Delete */}
                              <button
                                onClick={() => handleDeleteProduct(p.id, p.title)}
                                className="p-1 text-[#77716A] hover:text-rose-600"
                                title="Delete Product"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ORDERS TAB */}
              {activeTab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Search order #, customer, phone..."
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        className="py-1.5 px-3 text-xs bg-white border border-[#E8E1D8] w-64"
                      />
                      <select
                        value={orderStatusFilter}
                        onChange={(e) => setOrderStatusFilter(e.target.value)}
                        className="py-1.5 px-3 text-xs bg-white border border-[#E8E1D8]"
                      >
                        <option value="all">All Statuses</option>
                        <option value="Pending">Pending</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Processing">Processing</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                        <option value="Returned">Returned</option>
                      </select>
                    </div>
                  </div>

                  <div className="bg-white border border-[#E8E1D8] shadow-sm overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F3EEE7] border-b text-[#77716A]">
                          <th className="p-3">Order #</th>
                          <th className="p-3">Patron & Phone</th>
                          <th className="p-3">City</th>
                          <th className="p-3">Items</th>
                          <th className="p-3">Verified Total</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Tracking</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E1D8]">
                        {filteredOrders.map((ord) => (
                          <tr key={ord.id} className="hover:bg-[#FAF8F3]">
                            <td className="p-3 font-mono font-medium">#{ord.orderNumber}</td>
                            <td className="p-3">
                              <div className="font-semibold text-[#24211F]">{ord.customer.fullName}</div>
                              <div className="text-[11px] text-[#77716A]">{ord.customer.phone}</div>
                            </td>
                            <td className="p-3">{ord.shippingAddress.city}</td>
                            <td className="p-3">{ord.items.length} item(s)</td>
                            <td className="p-3 font-semibold">{formatPKR(ord.total)}</td>
                            <td className="p-3">
                              <select
                                value={ord.status}
                                onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value as OrderStatus)}
                                className="p-1 text-xs border border-[#E8E1D8] font-medium rounded"
                              >
                                <option value="Pending">Pending</option>
                                <option value="Confirmed">Confirmed</option>
                                <option value="Processing">Processing</option>
                                <option value="Shipped">Shipped</option>
                                <option value="Delivered">Delivered</option>
                                <option value="Cancelled">Cancelled</option>
                                <option value="Returned">Returned</option>
                              </select>
                            </td>
                            <td className="p-3 font-mono text-[11px]">
                              {ord.trackingNumber || 'Unassigned'}
                            </td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => {
                                  setSelectedOrder(ord);
                                  setNewTrackingNumber(ord.trackingNumber || '');
                                  setShowCancelOrderConfirm(false);
                                }}
                                className="px-2.5 py-1 bg-[#24211F] text-white text-[10px] uppercase font-semibold hover:bg-[#C5A46D] transition"
                              >
                                Details & Invoice
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* CATEGORIES TAB */}
              {activeTab === 'categories' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-serif text-base font-bold text-[#24211F]">
                      Store Categories & Subcategories
                    </h3>
                    <button
                      onClick={handleOpenAddCategory}
                      className="px-4 py-2 bg-[#24211F] text-white text-xs uppercase font-semibold tracking-wider hover:bg-[#C5A46D] transition flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Category</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {categories.map((cat) => (
                      <div key={cat.id} className="bg-white border border-[#E8E1D8] shadow-sm flex flex-col justify-between">
                        <div className="relative aspect-[16/9] overflow-hidden bg-stone-100">
                          <img src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
                          <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/70 text-white text-[10px] uppercase">
                            Order: {cat.order}
                          </div>
                        </div>

                        <div className="p-4 space-y-3">
                          <div>
                            <h4 className="font-serif text-lg font-bold text-[#24211F]">{cat.name}</h4>
                            <p className="text-xs text-[#77716A] line-clamp-2 mt-1">{cat.description}</p>
                          </div>

                          <div>
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#24211F] block mb-1">
                              Subcategories ({cat.subcategories.length}):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {cat.subcategories.map((sub) => (
                                <span key={sub} className="px-2 py-0.5 bg-[#FAF8F3] border border-[#E8E1D8] text-[10px] text-[#24211F]">
                                  {sub}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="pt-3 border-t border-[#FAF8F3] flex justify-end gap-2">
                            <button
                              onClick={() => {
                                setEditingCategory(cat);
                                setNewSubcatInput('');
                                setIsCategoryModalOpen(true);
                              }}
                              className="px-3 py-1 bg-[#FAF8F3] text-xs font-semibold hover:text-[#C5A46D]"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteCategory(cat)}
                              className="px-3 py-1 text-xs text-rose-600 hover:underline font-semibold"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* BANNERS TAB */}
              {activeTab === 'banners' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-serif text-base font-bold text-[#24211F]">
                      Hero Editorial Banners
                    </h3>
                    <button
                      onClick={handleOpenAddBanner}
                      className="px-4 py-2 bg-[#24211F] text-white text-xs uppercase font-semibold tracking-wider hover:bg-[#C5A46D] transition flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Banner Slide</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {banners.map((b) => (
                      <div key={b.id} className="bg-white border border-[#E8E1D8] overflow-hidden shadow-sm flex flex-col justify-between">
                        <div className="relative aspect-[16/9] bg-stone-900">
                          <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
                          <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/70 text-white text-[10px]">
                            Order #{b.order} {b.isActive ? '• Active' : '• Inactive'}
                          </div>
                        </div>
                        <div className="p-4 space-y-2">
                          <h4 className="font-serif text-base font-medium text-[#24211F]">{b.title}</h4>
                          <p className="text-xs text-[#77716A] line-clamp-2">{b.subtitle}</p>
                          <div className="flex justify-between items-center pt-2 border-t border-[#FAF8F3]">
                            <span className="text-[11px] text-[#C5A46D] font-medium">CTA: {b.buttonText}</span>
                            <div className="space-x-2">
                              <button
                                onClick={() => {
                                  setEditingBanner(b);
                                  setIsBannerModalOpen(true);
                                }}
                                className="text-xs text-[#24211F] hover:text-[#C5A46D] font-semibold"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDeleteBanner(b.id)}
                                className="text-xs text-rose-600 hover:underline"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* COUPONS TAB */}
              {activeTab === 'coupons' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-serif text-base font-bold text-[#24211F]">
                      Voucher & Promotional Codes
                    </h3>
                    <button
                      onClick={handleOpenAddCoupon}
                      className="px-4 py-2 bg-[#24211F] text-white text-xs uppercase font-semibold tracking-wider hover:bg-[#C5A46D] transition flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Create Voucher</span>
                    </button>
                  </div>

                  <div className="bg-white border border-[#E8E1D8] shadow-sm overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F3EEE7] border-b text-[#77716A]">
                          <th className="p-3">Coupon Code</th>
                          <th className="p-3">Discount</th>
                          <th className="p-3">Min Order</th>
                          <th className="p-3">Expiry</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E1D8]">
                        {coupons.map((c) => (
                          <tr key={c.id}>
                            <td className="p-3 font-mono font-bold text-[#24211F]">{c.code}</td>
                            <td className="p-3">
                              {c.discountType === 'percentage'
                                ? `${c.discountValue}% Off`
                                : formatPKR(c.discountValue)}
                            </td>
                            <td className="p-3">{formatPKR(c.minOrderAmount)}</td>
                            <td className="p-3 text-[#77716A]">{c.expiryDate || 'No Expiry'}</td>
                            <td className="p-3">
                              <span
                                className={`px-2 py-0.5 text-[10px] font-semibold rounded ${
                                  c.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-600'
                                }`}
                              >
                                {c.isActive ? 'Active' : 'Disabled'}
                              </span>
                            </td>
                            <td className="p-3 text-right space-x-2">
                              <button
                                onClick={() => {
                                  setEditingCoupon(c);
                                  setIsCouponModalOpen(true);
                                }}
                                className="text-xs text-[#24211F] hover:text-[#C5A46D] font-semibold"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDeleteCoupon(c.id, c.code)}
                                className="text-xs text-rose-600 hover:underline"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* CUSTOMERS TAB */}
              {activeTab === 'customers' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-serif text-base font-bold text-[#24211F]">
                      Patron Directory ({customers.length})
                    </h3>
                    <input
                      type="text"
                      placeholder="Search patron by name, email..."
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      className="py-1.5 px-3 text-xs bg-white border border-[#E8E1D8] w-64"
                    />
                  </div>

                  <div className="bg-white border border-[#E8E1D8] shadow-sm overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F3EEE7] border-b text-[#77716A]">
                          <th className="p-3">Patron Name</th>
                          <th className="p-3">Email Address</th>
                          <th className="p-3">Phone</th>
                          <th className="p-3">Orders Placed</th>
                          <th className="p-3">Lifetime Value</th>
                          <th className="p-3">Member Since</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E1D8]">
                        {filteredCustomers.map((cust) => (
                          <tr key={cust.uid} className="hover:bg-[#FAF8F3]">
                            <td className="p-3 font-semibold text-[#24211F]">{cust.displayName}</td>
                            <td className="p-3 text-[#77716A]">{cust.email}</td>
                            <td className="p-3">{cust.phoneNumber}</td>
                            <td className="p-3 font-medium">{cust.totalOrders} order(s)</td>
                            <td className="p-3 font-semibold">{formatPKR(cust.totalSpent)}</td>
                            <td className="p-3 text-[#77716A]">{formatDate(cust.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* AUDIT ACTIVITY LOGS TAB */}
              {activeTab === 'logs' && (
                <div className="space-y-4">
                  <h3 className="font-serif text-base font-bold text-[#24211F]">
                    Administrative Action Audit Log
                  </h3>
                  <div className="bg-white border border-[#E8E1D8] shadow-sm overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-[#F3EEE7] border-b text-[#77716A]">
                          <th className="p-3">Timestamp</th>
                          <th className="p-3">Action</th>
                          <th className="p-3">Details</th>
                          <th className="p-3">Admin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E1D8]">
                        {activityLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#FAF8F3]">
                            <td className="p-3 text-[#77716A] font-mono text-[11px]">
                              {new Date(log.timestamp).toLocaleString('en-PK')}
                            </td>
                            <td className="p-3 font-mono font-bold text-[#24211F]">{log.action}</td>
                            <td className="p-3 text-[#24211F]">{log.details}</td>
                            <td className="p-3 text-[#77716A]">{log.adminEmail}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SETTINGS TAB */}
              {activeTab === 'settings' && settings && (
                <form onSubmit={handleSaveSettings} className="space-y-6 max-w-3xl">
                  {/* General */}
                  <div className="bg-white p-5 border border-[#E8E1D8] space-y-3">
                    <h4 className="font-serif text-sm font-semibold text-[#24211F] uppercase tracking-wider">
                      Atelier Identity & Contact
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] uppercase font-semibold text-[#24211F] mb-1">
                          Store Name
                        </label>
                        <input
                          type="text"
                          value={settings.storeName}
                          onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                          className="w-full p-2 text-xs border border-[#E8E1D8]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase font-semibold text-[#24211F] mb-1">
                          WhatsApp Concierge #
                        </label>
                        <input
                          type="text"
                          value={settings.whatsappNumber}
                          onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })}
                          className="w-full p-2 text-xs border border-[#E8E1D8]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] uppercase font-semibold text-[#24211F] mb-1">
                          Official Phone
                        </label>
                        <input
                          type="text"
                          value={settings.contactPhone}
                          onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                          className="w-full p-2 text-xs border border-[#E8E1D8]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase font-semibold text-[#24211F] mb-1">
                          Official Email
                        </label>
                        <input
                          type="email"
                          value={settings.contactEmail}
                          onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                          className="w-full p-2 text-xs border border-[#E8E1D8]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase font-semibold text-[#24211F] mb-1">
                        Physical Boutique Coordinates (Lahore)
                      </label>
                      <input
                        type="text"
                        value={settings.address}
                        onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                        className="w-full p-2 text-xs border border-[#E8E1D8]"
                      />
                    </div>
                  </div>

                  {/* Announcement Bar & Shipping */}
                  <div className="bg-white p-5 border border-[#E8E1D8] space-y-3">
                    <h4 className="font-serif text-sm font-semibold text-[#24211F] uppercase tracking-wider">
                      Announcement Bar & Delivery Thresholds
                    </h4>
                    <div>
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#24211F] mb-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.announcementBarEnabled}
                          onChange={(e) =>
                            setSettings({ ...settings, announcementBarEnabled: e.target.checked })
                          }
                        />
                        <span>Enable Announcement Bar</span>
                      </label>
                      <input
                        type="text"
                        value={settings.announcementBarText}
                        onChange={(e) => setSettings({ ...settings, announcementBarText: e.target.value })}
                        className="w-full p-2 text-xs border border-[#E8E1D8]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] uppercase font-semibold text-[#24211F] mb-1">
                          Standard Delivery Charge (PKR)
                        </label>
                        <input
                          type="number"
                          value={settings.deliveryCharges}
                          onChange={(e) =>
                            setSettings({ ...settings, deliveryCharges: Number(e.target.value) })
                          }
                          className="w-full p-2 text-xs border border-[#E8E1D8]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase font-semibold text-[#24211F] mb-1">
                          Free Delivery Minimum Spend (PKR)
                        </label>
                        <input
                          type="number"
                          value={settings.freeDeliveryThreshold}
                          onChange={(e) =>
                            setSettings({ ...settings, freeDeliveryThreshold: Number(e.target.value) })
                          }
                          className="w-full p-2 text-xs border border-[#E8E1D8]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Payment Methods */}
                  <div className="bg-white p-5 border border-[#E8E1D8] space-y-3">
                    <h4 className="font-serif text-sm font-semibold text-[#24211F] uppercase tracking-wider">
                      Payment Channels (Pakistan)
                    </h4>
                    <p className="text-[11px] leading-relaxed text-amber-800 bg-amber-50 border border-amber-200 p-2">
                      Manual transfer options appear at checkout only when enabled and their payment instructions are filled in. Verify each bank account, IBAN and mobile wallet number before saving. Transfers are still verified manually; an order submission is not proof of payment.
                    </p>

                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#24211F] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.codEnabled}
                          onChange={(e) => setSettings({ ...settings, codEnabled: e.target.checked })}
                        />
                        <span>Cash on Delivery (COD)</span>
                      </label>
                    </div>

                    <div className="pt-2 border-t">
                      <label className="flex items-center gap-2 text-xs font-semibold text-[#24211F] mb-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settings.bankTransferEnabled}
                          onChange={(e) =>
                            setSettings({ ...settings, bankTransferEnabled: e.target.checked })
                          }
                        />
                        <span>Direct Bank Transfer</span>
                      </label>
                      <textarea
                        rows={3}
                        value={settings.bankDetails}
                        onChange={(e) => setSettings({ ...settings, bankDetails: e.target.value })}
                        className="w-full p-2 text-xs border border-[#E8E1D8] font-mono"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t">
                      <div>
                        <label className="flex items-center gap-2 text-xs font-semibold text-[#24211F] mb-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.easypaisaEnabled}
                            onChange={(e) =>
                              setSettings({ ...settings, easypaisaEnabled: e.target.checked })
                            }
                          />
                          <span>Easypaisa</span>
                        </label>
                        <textarea
                          rows={2}
                          value={settings.easypaisaDetails}
                          onChange={(e) =>
                            setSettings({ ...settings, easypaisaDetails: e.target.value })
                          }
                          className="w-full p-2 text-xs border border-[#E8E1D8]"
                        />
                      </div>

                      <div>
                        <label className="flex items-center gap-2 text-xs font-semibold text-[#24211F] mb-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.jazzcashEnabled}
                            onChange={(e) =>
                              setSettings({ ...settings, jazzcashEnabled: e.target.checked })
                            }
                          />
                          <span>JazzCash</span>
                        </label>
                        <textarea
                          rows={2}
                          value={settings.jazzcashDetails}
                          onChange={(e) =>
                            setSettings({ ...settings, jazzcashDetails: e.target.value })
                          }
                          className="w-full p-2 text-xs border border-[#E8E1D8]"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction === 'save-settings'}
                    className="px-6 py-3 bg-[#24211F] text-white text-xs uppercase tracking-widest font-semibold hover:bg-[#C5A46D] transition disabled:opacity-50"
                  >
                    {busyAction === 'save-settings' ? 'Saving...' : 'Save All Settings'}
                  </button>
                </form>
              )}

              {/* REVIEWS MODERATION TAB */}
              {activeTab === 'reviews' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-serif text-base font-bold text-[#24211F]">
                      Customer Review Moderation ({reviews.length})
                    </h3>
                    <select
                      aria-label="Filter reviews by status"
                      value={reviewStatusFilter}
                      onChange={(e) => setReviewStatusFilter(e.target.value)}
                      className="py-1.5 px-3 text-xs bg-white border border-[#E8E1D8]"
                    >
                      <option value="all">All Statuses</option>
                      <option value="pending">Pending Moderation</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>

                  {filteredReviews.length === 0 ? (
                    <div className="p-8 bg-white border border-[#E8E1D8] text-center text-xs text-[#77716A]">
                      No reviews found for this filter.
                    </div>
                  ) : (
                    <div className="bg-white border border-[#E8E1D8] shadow-sm overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#F3EEE7] border-b text-[#77716A]">
                            <th className="p-3">Patron & Product</th>
                            <th className="p-3">Rating</th>
                            <th className="p-3">Comment</th>
                            <th className="p-3">Status</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8E1D8]">
                          {filteredReviews.map((rev) => (
                            <tr key={rev.id} className="hover:bg-[#FAF8F3]">
                              <td className="p-3">
                                <div className="font-semibold text-[#24211F]">{rev.userName}</div>
                                <div className="text-[11px] text-[#77716A]">
                                  {rev.productName || rev.productId}
                                </div>
                              </td>
                              <td className="p-3 font-semibold text-[#C5A46D]">{rev.rating}/5</td>
                              <td className="p-3 max-w-md text-[#77716A]">{rev.comment}</td>
                              <td className="p-3">
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-semibold rounded uppercase ${
                                    rev.status === 'approved'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : rev.status === 'rejected'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {rev.status}
                                </span>
                              </td>
                              <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                                {rev.status !== 'approved' && (
                                  <button
                                    type="button"
                                    disabled={busyAction === `review-${rev.id}`}
                                    onClick={() => handleModerateReview(rev.id, 'approved')}
                                    className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-semibold uppercase rounded disabled:opacity-50"
                                  >
                                    Approve
                                  </button>
                                )}
                                {rev.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    disabled={busyAction === `review-${rev.id}`}
                                    onClick={() => handleModerateReview(rev.id, 'rejected')}
                                    className="px-2 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-semibold uppercase rounded disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReview(rev.id)}
                                  className="p-1 text-[#77716A] hover:text-rose-600"
                                  title="Delete Review"
                                  aria-label={`Delete review by ${rev.userName}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* SUBSCRIBERS TAB */}
              {activeTab === 'subscribers' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-serif text-base font-bold text-[#24211F]">
                      Private List Subscribers ({subscribers.length})
                    </h3>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Search subscriber email..."
                        value={subscriberSearch}
                        onChange={(e) => setSubscriberSearch(e.target.value)}
                        className="py-1.5 px-3 text-xs bg-white border border-[#E8E1D8] w-60"
                      />
                      <button
                        type="button"
                        onClick={handleExportSubscribersCsv}
                        disabled={subscribers.length === 0}
                        className="px-3 py-1.5 bg-[#24211F] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#C5A46D] transition flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                      </button>
                    </div>
                  </div>

                  {filteredSubscribers.length === 0 ? (
                    <div className="p-8 bg-white border border-[#E8E1D8] text-center text-xs text-[#77716A]">
                      No newsletter subscribers recorded yet.
                    </div>
                  ) : (
                    <div className="bg-white border border-[#E8E1D8] shadow-sm overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#F3EEE7] border-b text-[#77716A]">
                            <th className="p-3">Subscriber Email</th>
                            <th className="p-3">Subscribed At</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8E1D8]">
                          {filteredSubscribers.map((sub) => (
                            <tr key={sub.id} className="hover:bg-[#FAF8F3]">
                              <td className="p-3 font-medium text-[#24211F]">{sub.email}</td>
                              <td className="p-3 text-[#77716A]">
                                {sub.subscribedAt ? formatDate(sub.subscribedAt) : '—'}
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSubscriber(sub)}
                                  className="text-xs text-rose-600 hover:underline font-semibold"
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* SECURITY / CHANGE ADMIN PASSWORD TAB */}
              {activeTab === 'security' && (
                <div className="max-w-xl bg-white p-6 border border-[#E8E1D8] space-y-5 shadow-sm">
                  <div className="flex items-start gap-3 border-b border-[#E8E1D8] pb-4">
                    <div className="p-2.5 bg-[#F3EEE7] text-[#C5A46D] rounded">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-serif text-base font-bold text-[#24211F]">
                        Administrator Password & Credential Security
                      </h3>
                      <p className="text-xs text-[#77716A] mt-0.5">
                        Signed in as <strong>{currentUser?.email || 'Administrator'}</strong>. Re-authentication with your current password is required before rotating your credential.
                      </p>
                    </div>
                  </div>

                  {pwdError && (
                    <div
                      role="alert"
                      className="p-3 bg-rose-50 border border-rose-300 text-rose-700 text-xs"
                    >
                      {pwdError}
                    </div>
                  )}

                  {pwdSuccess && (
                    <div className="p-3 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-medium">
                      {pwdSuccess}
                    </div>
                  )}

                  <form onSubmit={handleChangeAdminPassword} className="space-y-4 text-xs">
                    <div>
                      <label
                        htmlFor="admin-current-password"
                        className="block uppercase font-semibold text-[#24211F] mb-1"
                      >
                        Current Password *
                      </label>
                      <input
                        id="admin-current-password"
                        type={showSecurityPwds ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={currentPwd}
                        onChange={(e) => setCurrentPwd(e.target.value)}
                        className="w-full p-2.5 border border-[#E8E1D8] bg-[#FAF8F3] focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="admin-new-password"
                        className="block uppercase font-semibold text-[#24211F] mb-1"
                      >
                        New Password (Minimum 12 Characters) *
                      </label>
                      <input
                        id="admin-new-password"
                        type={showSecurityPwds ? 'text' : 'password'}
                        required
                        minLength={12}
                        autoComplete="new-password"
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        className="w-full p-2.5 border border-[#E8E1D8] bg-[#FAF8F3] focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="admin-confirm-password"
                        className="block uppercase font-semibold text-[#24211F] mb-1"
                      >
                        Confirm New Password *
                      </label>
                      <input
                        id="admin-confirm-password"
                        type={showSecurityPwds ? 'text' : 'password'}
                        required
                        minLength={12}
                        autoComplete="new-password"
                        value={confirmPwd}
                        onChange={(e) => setConfirmPwd(e.target.value)}
                        className="w-full p-2.5 border border-[#E8E1D8] bg-[#FAF8F3] focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#77716A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showSecurityPwds}
                        onChange={(e) => setShowSecurityPwds(e.target.checked)}
                      />
                      <span>Show passwords</span>
                    </label>

                    <button
                      type="submit"
                      disabled={pwdSaving}
                      className="px-6 py-3 bg-[#24211F] text-white text-xs uppercase tracking-widest font-semibold hover:bg-[#C5A46D] transition disabled:opacity-50"
                    >
                      {pwdSaving ? 'Updating Password...' : 'Update Administrator Password'}
                    </button>
                  </form>

                  <div className="border-t border-[#E8E1D8] pt-5 space-y-3">
                    <div>
                      <h4 className="font-serif text-base font-bold text-[#24211F]">Administrator Account Details</h4>
                      <p className="text-[11px] text-[#77716A] mt-1">Save the administrator name and contact number. Login email remains protected and is changed only through an email-verification link.</p>
                    </div>
                    {profileError && <div role="alert" className="p-2.5 bg-rose-50 border border-rose-300 text-rose-700 text-xs">{profileError}</div>}
                    {profileSuccess && <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs">{profileSuccess}</div>}
                    <form onSubmit={handleSaveAdminProfile} className="space-y-3 text-xs">
                      <div>
                        <label htmlFor="admin-profile-name" className="block uppercase font-semibold text-[#24211F] mb-1">Administrator Name *</label>
                        <input id="admin-profile-name" required maxLength={100} value={adminProfileName} onChange={(e) => setAdminProfileName(e.target.value)} className="w-full p-2.5 border border-[#E8E1D8] bg-[#FAF8F3] focus:outline-none focus:border-[#C5A46D]" />
                      </div>
                      <div>
                        <label htmlFor="admin-profile-phone" className="block uppercase font-semibold text-[#24211F] mb-1">Contact Number</label>
                        <input id="admin-profile-phone" maxLength={30} value={adminProfilePhone} onChange={(e) => setAdminProfilePhone(e.target.value)} placeholder="+92 300 0000000" className="w-full p-2.5 border border-[#E8E1D8] bg-[#FAF8F3] focus:outline-none focus:border-[#C5A46D]" />
                      </div>
                      <div>
                        <label className="block uppercase font-semibold text-[#24211F] mb-1">Current Login Email</label>
                        <input value={currentUser?.email || ''} readOnly className="w-full p-2.5 border border-[#E8E1D8] bg-stone-100 text-[#77716A]" />
                      </div>
                      <button type="submit" disabled={profileSaving} className="px-6 py-3 bg-[#24211F] text-white text-xs uppercase tracking-widest font-semibold hover:bg-[#C5A46D] transition disabled:opacity-50">
                        {profileSaving ? 'Saving Account Details...' : 'Save Administrator Details'}
                      </button>
                    </form>
                  </div>

                  <div className="border-t border-[#E8E1D8] pt-5 space-y-3">
                    <div>
                      <h4 className="font-serif text-base font-bold text-[#24211F]">Change Administrator Login Email</h4>
                      <p className="text-[11px] text-[#77716A] mt-1">A verification link is sent to the new address. The login email is not changed until the recipient confirms it.</p>
                    </div>
                    {emailChangeError && <div role="alert" className="p-2.5 bg-rose-50 border border-rose-300 text-rose-700 text-xs">{emailChangeError}</div>}
                    {emailChangeSuccess && <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs">{emailChangeSuccess}</div>}
                    <form onSubmit={handleRequestAdminEmailChange} className="space-y-3 text-xs">
                      <div>
                        <label htmlFor="admin-new-email" className="block uppercase font-semibold text-[#24211F] mb-1">New Login Email *</label>
                        <input id="admin-new-email" type="email" required value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} placeholder="new-address@example.com" className="w-full p-2.5 border border-[#E8E1D8] bg-[#FAF8F3] focus:outline-none focus:border-[#C5A46D]" />
                      </div>
                      <div>
                        <label htmlFor="admin-email-current-password" className="block uppercase font-semibold text-[#24211F] mb-1">Password to Confirm Email Change *</label>
                        <input id="admin-email-current-password" type="password" required autoComplete="current-password" value={emailCurrentPassword} onChange={(e) => setEmailCurrentPassword(e.target.value)} className="w-full p-2.5 border border-[#E8E1D8] bg-[#FAF8F3] focus:outline-none focus:border-[#C5A46D]" />
                      </div>
                      <button type="submit" disabled={emailChangeSaving} className="px-6 py-3 border border-[#24211F] text-[#24211F] text-xs uppercase tracking-widest font-semibold hover:bg-[#F3EEE7] transition disabled:opacity-50">
                        {emailChangeSaving ? 'Sending Verification...' : 'Verify New Login Email'}
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =========================================================
            PRODUCT ADD / EDIT MODAL WITH 4-IMAGE UPLOADER
            ========================================================= */}
        {isProductModalOpen && editingProduct && (
          <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-white max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 border border-[#E8E1D8] shadow-2xl space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-serif text-lg font-bold">
                  {editingProduct.id.startsWith('prod-') ? 'Add New Luxury Piece' : 'Edit Product'}
                </h3>
                <button onClick={() => setIsProductModalOpen(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
                {/* Image Upload Zone (Strict Maximum 4 Images) */}
                <div className="p-4 bg-[#FAF8F3] border border-[#E8E1D8] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-xs text-[#24211F] uppercase tracking-wider block">
                        Product Imagery (Maximum 4 Images) *
                      </span>
                      <span className="text-[11px] text-[#77716A]">
                        {editingProduct.images.length}/4 images uploaded. First image serves as the main storefront cover.
                      </span>
                    </div>

                    {editingProduct.images.length < 4 && (
                      <label className="px-3 py-1.5 bg-[#24211F] text-white text-xs font-semibold rounded cursor-pointer hover:bg-[#C5A46D] transition flex items-center gap-1.5 shadow">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload File</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/jpg"
                          multiple
                          onChange={handleProductImageUpload}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  {imageUploadProgress !== null && (
                    <div className="w-full bg-[#E8E1D8] h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-[#C5A46D] h-full transition-all duration-300"
                        style={{ width: `${imageUploadProgress}%` }}
                      />
                    </div>
                  )}

                  {/* Previews Grid */}
                  <div className="grid grid-cols-4 gap-2.5 pt-2">
                    {editingProduct.images.map((img, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-[3/4] border border-[#E8E1D8] bg-white group overflow-hidden"
                      >
                        <img src={img} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />

                        {idx === 0 && (
                          <div className="absolute top-1 left-1 px-1.5 py-0.5 bg-[#C5A46D] text-white text-[9px] font-bold rounded flex items-center gap-1 shadow">
                            <Star className="w-2.5 h-2.5 fill-white" />
                            <span>Cover</span>
                          </div>
                        )}

                        {/* Controls Overlay */}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex flex-col justify-between p-1 text-white">
                          <div className="flex justify-between items-center">
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() => handleMakeMainImage(idx)}
                                className="text-[9px] bg-[#C5A46D] px-1 py-0.5 rounded font-semibold hover:bg-white hover:text-[#24211F]"
                                title="Set as Cover"
                              >
                                Set Cover
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveProductImage(idx)}
                              className="text-rose-400 hover:text-rose-200 p-0.5 ml-auto"
                              title="Remove Image"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex justify-between text-[10px]">
                            {idx > 0 ? (
                              <button
                                type="button"
                                onClick={() => handleReorderImage(idx, 'left')}
                                className="hover:text-[#C5A46D]"
                              >
                                ←
                              </button>
                            ) : <span />}
                            {idx < editingProduct.images.length - 1 ? (
                              <button
                                type="button"
                                onClick={() => handleReorderImage(idx, 'right')}
                                className="hover:text-[#C5A46D]"
                              >
                                →
                              </button>
                            ) : <span />}
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Placeholder slots for up to 4 */}
                    {[...Array(Math.max(0, 4 - editingProduct.images.length))].map((_, i) => (
                      <div
                        key={i}
                        className="aspect-[3/4] border-2 border-dashed border-[#E8E1D8] flex flex-col items-center justify-center text-[#A49F98] text-[10px] p-2 text-center"
                      >
                        <ImageIcon className="w-5 h-5 mb-1 opacity-40" />
                        <span>Slot {editingProduct.images.length + i + 1}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block uppercase font-semibold text-[#24211F] mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.title}
                    onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })}
                    className="w-full p-2 border border-[#E8E1D8]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block uppercase font-semibold text-[#24211F] mb-1">Category *</label>
                    <select
                      value={editingProduct.category}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          category: e.target.value as ProductCategory,
                        })
                      }
                      className="w-full p-2 border border-[#E8E1D8]"
                    >
                      <option value="jewellery">Jewellery</option>
                      <option value="skincare">Skincare</option>
                      <option value="clothing">Clothing</option>
                    </select>
                  </div>

                  <div>
                    <label className="block uppercase font-semibold text-[#24211F] mb-1">Subcategory</label>
                    <input
                      type="text"
                      value={editingProduct.subcategory}
                      onChange={(e) => setEditingProduct({ ...editingProduct, subcategory: e.target.value })}
                      className="w-full p-2 border border-[#E8E1D8]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block uppercase font-semibold text-[#24211F] mb-1">Original Price (PKR) *</label>
                    <input
                      type="number"
                      required
                      value={editingProduct.price}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                      }
                      className="w-full p-2 border border-[#E8E1D8]"
                    />
                  </div>

                  <div>
                    <label className="block uppercase font-semibold text-[#24211F] mb-1">Discounted Price (PKR)</label>
                    <input
                      type="number"
                      value={editingProduct.discountPrice || ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          discountPrice: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      placeholder="Optional"
                      className="w-full p-2 border border-[#E8E1D8]"
                    />
                  </div>

                  <div>
                    <label className="block uppercase font-semibold text-[#24211F] mb-1">Stock Quantity *</label>
                    <input
                      type="number"
                      required
                      value={editingProduct.stock}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })
                      }
                      className="w-full p-2 border border-[#E8E1D8]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block uppercase font-semibold text-[#24211F] mb-1">SKU *</label>
                    <input
                      type="text"
                      required
                      value={editingProduct.sku}
                      onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                      className="w-full p-2 border border-[#E8E1D8]"
                    />
                  </div>

                  <div>
                    <label className="block uppercase font-semibold text-[#24211F] mb-1">Approval Status</label>
                    <select
                      value={editingProduct.status}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          status: e.target.value as ProductStatus,
                        })
                      }
                      className="w-full p-2 border border-[#E8E1D8] font-semibold"
                    >
                      <option value="Draft">Draft</option>
                      <option value="Pending Approval">Pending Approval</option>
                      <option value="Approved">Approved</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block uppercase font-semibold text-[#24211F] mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={editingProduct.description}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, description: e.target.value })
                    }
                    className="w-full p-2 border border-[#E8E1D8]"
                  />
                </div>

                <div className="flex flex-wrap gap-4 pt-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.isPublished}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, isPublished: e.target.checked })
                      }
                    />
                    <span>Publish to Live Storefront</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.isFeatured}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, isFeatured: e.target.checked })
                      }
                    />
                    <span>Featured Piece</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.isBestSeller}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, isBestSeller: e.target.checked })
                      }
                    />
                    <span>Best Seller</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.isNewArrival}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, isNewArrival: e.target.checked })
                      }
                    />
                    <span>New Arrival</span>
                  </label>
                </div>

                <div className="pt-4 flex justify-end gap-2 border-t">
                  <button
                    type="button"
                    onClick={() => setIsProductModalOpen(false)}
                    className="px-4 py-2 border text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#24211F] text-white text-xs uppercase font-semibold hover:bg-[#C5A46D]"
                  >
                    Save Product
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================
            REJECT PRODUCT MODAL
            ========================================================= */}
        {rejectingProduct && (
          <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-white max-w-md w-full p-6 border border-[#E8E1D8] shadow-2xl space-y-4">
              <h3 className="font-serif text-lg font-bold text-rose-800">
                Reject Product: {rejectingProduct.title}
              </h3>
              <p className="text-xs text-[#77716A]">
                Provide an administrative note explaining why this piece was rejected.
              </p>
              <form onSubmit={handleRejectSubmit} className="space-y-3">
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Photography resolution does not meet luxury standards or specs incomplete."
                  value={rejectionNoteInput}
                  onChange={(e) => setRejectionNoteInput(e.target.value)}
                  className="w-full p-2.5 text-xs border border-[#E8E1D8]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setRejectingProduct(null)}
                    className="px-4 py-2 border text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-rose-700 text-white text-xs uppercase font-semibold hover:bg-rose-800"
                  >
                    Confirm Rejection
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================
            CATEGORY ADD / EDIT MODAL
            ========================================================= */}
        {isCategoryModalOpen && editingCategory && (
          <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-white max-w-lg w-full p-6 border border-[#E8E1D8] shadow-2xl space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-serif text-lg font-bold">Manage Category</h3>
                <button onClick={() => setIsCategoryModalOpen(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveCategory} className="space-y-3.5 text-xs">
                <div>
                  <label className="block uppercase font-semibold mb-1">Category Name *</label>
                  <input
                    type="text"
                    required
                    value={editingCategory.name}
                    onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                    className="w-full p-2 border"
                  />
                </div>

                <div>
                  <label className="block uppercase font-semibold mb-1">Slug</label>
                  <select
                    value={editingCategory.slug}
                    onChange={(e) =>
                      setEditingCategory({
                        ...editingCategory,
                        slug: e.target.value as ProductCategory,
                      })
                    }
                    className="w-full p-2 border"
                  >
                    <option value="jewellery">jewellery</option>
                    <option value="skincare">skincare</option>
                    <option value="clothing">clothing</option>
                  </select>
                </div>

                <div>
                  <label className="block uppercase font-semibold mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={editingCategory.description}
                    onChange={(e) =>
                      setEditingCategory({ ...editingCategory, description: e.target.value })
                    }
                    className="w-full p-2 border"
                  />
                </div>

                <div>
                  <label className="block uppercase font-semibold mb-1">Category Image File</label>
                  <div className="flex items-center gap-3">
                    <img src={editingCategory.image} alt="preview" className="w-12 h-12 object-cover border" />
                    <label className="px-3 py-1.5 bg-[#24211F] text-white text-xs font-semibold rounded cursor-pointer hover:bg-[#C5A46D]">
                      Upload Image
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCategoryImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Subcategories Tag Manager */}
                <div>
                  <label className="block uppercase font-semibold mb-1">Subcategories</label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      placeholder="e.g. Bangles or Serums"
                      value={newSubcatInput}
                      onChange={(e) => setNewSubcatInput(e.target.value)}
                      className="flex-1 p-2 border"
                    />
                    <button
                      type="button"
                      onClick={handleAddSubcat}
                      className="px-3 py-1.5 bg-[#24211F] text-white font-semibold"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {editingCategory.subcategories.map((sub) => (
                      <span
                        key={sub}
                        className="px-2 py-1 bg-[#FAF8F3] border border-[#E8E1D8] text-[11px] flex items-center gap-1.5"
                      >
                        <span>{sub}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSubcat(sub)}
                          className="text-rose-600 hover:text-rose-800"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 flex justify-end gap-2 border-t">
                  <button type="button" onClick={() => setIsCategoryModalOpen(false)} className="px-4 py-2 border">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-2 bg-[#24211F] text-white font-semibold">
                    Save Category
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================
            BANNER ADD / EDIT MODAL
            ========================================================= */}
        {isBannerModalOpen && editingBanner && (
          <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-white max-w-lg w-full p-6 border border-[#E8E1D8] shadow-2xl space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-serif text-lg font-bold">Manage Hero Banner</h3>
                <button onClick={() => setIsBannerModalOpen(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveBanner} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Headline *</label>
                  <input
                    type="text"
                    required
                    value={editingBanner.title}
                    onChange={(e) => setEditingBanner({ ...editingBanner, title: e.target.value })}
                    className="w-full p-2 border"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Subtitle</label>
                  <input
                    type="text"
                    value={editingBanner.subtitle}
                    onChange={(e) => setEditingBanner({ ...editingBanner, subtitle: e.target.value })}
                    className="w-full p-2 border"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Upload Banner Visual</label>
                  <div className="flex items-center gap-3">
                    <img src={editingBanner.imageUrl} alt="preview" className="w-20 h-12 object-cover border" />
                    <label className="px-3 py-1.5 bg-[#24211F] text-white text-xs font-semibold rounded cursor-pointer hover:bg-[#C5A46D]">
                      Upload Image
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleBannerImageUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Button Text</label>
                    <input
                      type="text"
                      value={editingBanner.buttonText}
                      onChange={(e) => setEditingBanner({ ...editingBanner, buttonText: e.target.value })}
                      className="w-full p-2 border"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Order #</label>
                    <input
                      type="number"
                      value={editingBanner.order}
                      onChange={(e) => setEditingBanner({ ...editingBanner, order: Number(e.target.value) })}
                      className="w-full p-2 border"
                    />
                  </div>
                </div>
                <div className="flex gap-4 pt-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingBanner.isActive}
                      onChange={(e) => setEditingBanner({ ...editingBanner, isActive: e.target.checked })}
                    />
                    <span>Active on Storefront</span>
                  </label>
                </div>
                <div className="pt-3 flex justify-end gap-2 border-t">
                  <button type="button" onClick={() => setIsBannerModalOpen(false)} className="px-3 py-1.5 border">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-1.5 bg-[#24211F] text-white font-semibold">
                    Save Banner
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================
            COUPON ADD / EDIT MODAL
            ========================================================= */}
        {isCouponModalOpen && editingCoupon && (
          <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-white max-w-md w-full p-6 border border-[#E8E1D8] shadow-2xl space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-serif text-lg font-bold">Manage Promotional Voucher</h3>
                <button onClick={() => setIsCouponModalOpen(false)}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveCoupon} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Voucher Code *</label>
                  <input
                    type="text"
                    required
                    value={editingCoupon.code}
                    onChange={(e) => setEditingCoupon({ ...editingCoupon, code: e.target.value.toUpperCase() })}
                    className="w-full p-2 border uppercase font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Discount Type</label>
                    <select
                      value={editingCoupon.discountType}
                      onChange={(e) =>
                        setEditingCoupon({
                          ...editingCoupon,
                          discountType: e.target.value as 'percentage' | 'fixed',
                        })
                      }
                      className="w-full p-2 border"
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed PKR (Rs.)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Discount Value</label>
                    <input
                      type="number"
                      required
                      value={editingCoupon.discountValue}
                      onChange={(e) => setEditingCoupon({ ...editingCoupon, discountValue: Number(e.target.value) })}
                      className="w-full p-2 border"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Minimum Order Amount (PKR)</label>
                  <input
                    type="number"
                    value={editingCoupon.minOrderAmount}
                    onChange={(e) => setEditingCoupon({ ...editingCoupon, minOrderAmount: Number(e.target.value) })}
                    className="w-full p-2 border"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={editingCoupon.expiryDate || ''}
                    onChange={(e) => setEditingCoupon({ ...editingCoupon, expiryDate: e.target.value })}
                    className="w-full p-2 border"
                  />
                </div>
                <div className="flex gap-4 pt-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingCoupon.isActive}
                      onChange={(e) => setEditingCoupon({ ...editingCoupon, isActive: e.target.checked })}
                    />
                    <span>Active Voucher</span>
                  </label>
                </div>
                <div className="pt-3 flex justify-end gap-2 border-t">
                  <button type="button" onClick={() => setIsCouponModalOpen(false)} className="px-3 py-1.5 border">
                    Cancel
                  </button>
                  <button type="submit" className="px-4 py-1.5 bg-[#24211F] text-white font-semibold">
                    Save Voucher
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* =========================================================
            ORDER DETAIL & TAX INVOICE MODAL
            ========================================================= */}
        {selectedOrder && (
          <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-white max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 border border-[#E8E1D8] shadow-2xl space-y-4">
              <div className="flex justify-between items-center border-b pb-3">
                <div>
                  <h3 className="font-serif text-lg font-bold">Order #{selectedOrder.orderNumber}</h3>
                  <div className="text-[11px] text-[#77716A]">Placed: {formatDate(selectedOrder.createdAt)}</div>
                </div>
                <button onClick={() => setSelectedOrder(null)}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Status & Courier Tracking */}
              <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#24211F]">Status:</span>
                  <select
                    value={selectedOrder.status}
                    onChange={(e) => handleUpdateOrderStatus(selectedOrder.id, e.target.value as OrderStatus)}
                    className="p-1 border bg-white"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Processing">Processing</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Returned">Returned</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="manual-courier-ref" className="font-semibold text-[#24211F] sr-only">
                    Manual Courier Tracking Reference
                  </label>
                  <input
                    id="manual-courier-ref"
                    type="text"
                    placeholder="Manual Courier Tracking Reference"
                    aria-label="Manual Courier Tracking Reference"
                    value={newTrackingNumber}
                    onChange={(e) => setNewTrackingNumber(e.target.value)}
                    className="p-1 border bg-white text-xs font-mono"
                  />
                  <button
                    type="button"
                    disabled={busyAction === `order-${selectedOrder.id}`}
                    onClick={() => handleUpdateOrderStatus(selectedOrder.id, selectedOrder.status)}
                    className="px-2.5 py-1 bg-[#24211F] text-white text-[11px] font-semibold disabled:opacity-50"
                  >
                    Save Reference
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[#77716A]">
                Note: Courier tracking is stored as a manual reference on the order; no automated third-party courier webhook is connected.
              </p>

              {/* Recipient Coordinates */}
              <div className="grid grid-cols-2 gap-4 text-xs text-[#77716A] border-b pb-3">
                <div>
                  <div className="font-semibold text-[#24211F] uppercase mb-1">Patron Info</div>
                  <div>{selectedOrder.customer.fullName}</div>
                  <div>Phone: {selectedOrder.customer.phone}</div>
                  <div>WhatsApp: {selectedOrder.customer.whatsapp}</div>
                  <div>Email: {selectedOrder.customer.email}</div>
                </div>
                <div>
                  <div className="font-semibold text-[#24211F] uppercase mb-1">Shipping Destination</div>
                  <div>{selectedOrder.shippingAddress.addressLine}</div>
                  <div>{selectedOrder.shippingAddress.city}, Pakistan</div>
                  {selectedOrder.shippingAddress.postalCode && (
                    <div>Postal Code: {selectedOrder.shippingAddress.postalCode}</div>
                  )}
                </div>
              </div>

              {/* Items */}
              <div className="space-y-2 border-b pb-3 text-xs">
                <div className="font-semibold text-[#24211F] uppercase">Ordered Creations</div>
                {selectedOrder.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between items-center">
                    <div>
                      <span className="font-medium text-[#24211F]">{it.title}</span>
                      <span className="text-[#77716A] ml-2">x{it.quantity}</span>
                    </div>
                    <span className="font-semibold">{formatPKR(it.price * it.quantity)}</span>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="text-xs space-y-1 text-[#77716A]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatPKR(selectedOrder.subtotal)}</span>
                </div>
                {selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatPKR(selectedOrder.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery Charges</span>
                  <span>{formatPKR(selectedOrder.deliveryCharges)}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#24211F] pt-2 border-t">
                  <span>Total Due</span>
                  <span>{formatPKR(selectedOrder.total)}</span>
                </div>
              </div>

              {/* Cancel Order Section */}
              {showCancelOrderConfirm ? (
                <div className="p-3 bg-rose-50 border border-rose-200 text-xs space-y-2">
                  <span className="font-semibold text-rose-800">
                    Confirm Order Cancellation (Restores Inventory):
                  </span>
                  <input
                    type="text"
                    placeholder="Reason for cancellation..."
                    value={cancelReasonInput}
                    onChange={(e) => setCancelReasonInput(e.target.value)}
                    className="w-full p-1.5 border bg-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCancelOrderConfirm(false)}
                      className="px-3 py-1 border"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelOrder}
                      className="px-3 py-1 bg-rose-700 text-white font-semibold"
                    >
                      Confirm Cancel Order
                    </button>
                  </div>
                </div>
              ) : selectedOrder.status !== 'Cancelled' ? (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCancelOrderConfirm(true)}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    Cancel this order & return inventory
                  </button>
                </div>
              ) : null}

              <div className="pt-3 flex justify-end gap-2 border-t">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 border border-[#24211F] text-[#24211F] text-xs font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Tax Invoice</span>
                </button>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="px-4 py-2 bg-[#24211F] text-white text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================
            PRODUCT PREVIEW MODAL
            ========================================================= */}
        {productPreview && (
          <div className="fixed inset-0 z-60 bg-black/70 flex items-center justify-center p-4">
            <div className="bg-[#FAF8F3] max-w-lg w-full p-6 border border-[#E8E1D8] shadow-2xl relative space-y-4">
              <button
                onClick={() => setProductPreview(null)}
                className="absolute top-4 right-4 p-1 text-[#77716A]"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="text-[10px] uppercase tracking-widest text-[#C5A46D] font-semibold">
                Storefront Simulation Preview
              </div>
              <div className="aspect-[3/4] overflow-hidden border">
                <img
                  src={productPreview.images[0] || 'https://via.placeholder.com/400'}
                  alt={productPreview.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <h4 className="font-serif text-xl font-medium text-[#24211F]">{productPreview.title}</h4>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-semibold text-base text-[#24211F]">
                    {formatPKR(productPreview.discountPrice ?? productPreview.price)}
                  </span>
                  {productPreview.discountPrice && (
                    <span className="text-xs text-[#77716A] line-through">
                      {formatPKR(productPreview.price)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#77716A] mt-2 line-clamp-3">{productPreview.description}</p>
              </div>
              <div className="pt-2 border-t flex justify-between items-center text-xs">
                <span>
                  Status: <strong>{productPreview.status}</strong> (
                  {productPreview.isPublished ? 'Published' : 'Hidden'})
                </span>
                <button
                  onClick={() => setProductPreview(null)}
                  className="px-4 py-1.5 bg-[#24211F] text-white"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =========================================================
            IN-APP CONFIRMATION DIALOG (REPLACES window.confirm)
            ========================================================= */}
        {confirmDialog && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label={confirmDialog.title}
            className="fixed inset-0 z-70 bg-black/75 flex items-center justify-center p-4"
          >
            <div className="bg-white max-w-md w-full p-6 border border-[#E8E1D8] shadow-2xl space-y-4">
              <h3 className="font-serif text-lg font-bold text-[#24211F]">
                {confirmDialog.title}
              </h3>
              <p className="text-xs text-[#77716A] leading-relaxed">{confirmDialog.message}</p>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E8E1D8]">
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 py-2 border border-[#E8E1D8] text-xs font-medium text-[#24211F]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const action = confirmDialog.onConfirm;
                    setConfirmDialog(null);
                    await action();
                  }}
                  className={`px-4 py-2 text-xs uppercase font-semibold text-white ${
                    confirmDialog.variant === 'danger'
                      ? 'bg-rose-700 hover:bg-rose-800'
                      : 'bg-[#24211F] hover:bg-[#C5A46D]'
                  }`}
                >
                  {confirmDialog.confirmLabel}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
