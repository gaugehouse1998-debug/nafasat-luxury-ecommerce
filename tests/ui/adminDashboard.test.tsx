import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { INITIAL_SETTINGS } from '../../src/data/initialData';
import { Product, Order, Review, Subscriber } from '../../src/types';

const mockAuthState = {
  currentUser: null as { uid: string; email: string; displayName: string; emailVerified?: boolean } | null,
  userProfile: null as { uid: string; email: string; displayName?: string; phoneNumber?: string; role: 'admin' | 'customer' } | null,
  isAdmin: false,
  isLoading: false,
  signUpWithEmail: vi.fn(),
  signInWithEmail: vi.fn(),
  adminSignInWithEmail: vi.fn(),
  changeAdminPassword: vi.fn(),
  updateAdminProfile: vi.fn(),
  requestAdminEmailChange: vi.fn(),
  sendAdminVerificationEmail: vi.fn(),
  refreshClaims: vi.fn(),
  sendResetEmail: vi.fn(),
  logout: vi.fn(),
  refreshProfile: vi.fn(),
};

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

const mockGetAllProductsAdmin = vi.fn();
const mockSaveProduct = vi.fn();
const mockDeleteProduct = vi.fn();
const mockApproveProduct = vi.fn();
const mockRejectProduct = vi.fn();
const mockSetProductPublishStatus = vi.fn();
const mockGetCategories = vi.fn();
const mockSaveCategory = vi.fn();
const mockDeleteCategory = vi.fn();
const mockGetBanners = vi.fn();
const mockSaveBanner = vi.fn();
const mockDeleteBanner = vi.fn();
const mockGetCoupons = vi.fn();
const mockSaveCoupon = vi.fn();
const mockDeleteCoupon = vi.fn();
const mockGetOrders = vi.fn();
const mockUpdateOrderStatus = vi.fn();
const mockCancelOrder = vi.fn();
const mockGetCustomersList = vi.fn();
const mockGetStoreSettings = vi.fn();
const mockUpdateStoreSettings = vi.fn();
const mockInitializeMissingDemoRecords = vi.fn();
const mockGetActivityLogs = vi.fn();
const mockUploadImageFile = vi.fn();
const mockGetReviewsAdmin = vi.fn();
const mockModerateReview = vi.fn();
const mockDeleteReview = vi.fn();
const mockGetSubscribers = vi.fn();
const mockDeleteSubscriber = vi.fn();

vi.mock('../../src/services/storeService', () => ({
  getAllProductsAdmin: () => mockGetAllProductsAdmin(),
  saveProduct: (p: Product) => mockSaveProduct(p),
  deleteProduct: (id: string) => mockDeleteProduct(id),
  approveProduct: (id: string) => mockApproveProduct(id),
  rejectProduct: (id: string, note: string) => mockRejectProduct(id, note),
  setProductPublishStatus: (id: string, pub: boolean) =>
    mockSetProductPublishStatus(id, pub),
  getCategories: () => mockGetCategories(),
  saveCategory: (c: unknown) => mockSaveCategory(c),
  deleteCategory: (id: string) => mockDeleteCategory(id),
  getBanners: () => mockGetBanners(),
  saveBanner: (b: unknown) => mockSaveBanner(b),
  deleteBanner: (id: string) => mockDeleteBanner(id),
  getCoupons: () => mockGetCoupons(),
  saveCoupon: (c: unknown) => mockSaveCoupon(c),
  deleteCoupon: (id: string) => mockDeleteCoupon(id),
  getOrders: () => mockGetOrders(),
  updateOrderStatus: (id: string, st: string, tr?: string) =>
    mockUpdateOrderStatus(id, st, tr),
  cancelOrder: (id: string, reason?: string) => mockCancelOrder(id, reason),
  getCustomersList: () => mockGetCustomersList(),
  getStoreSettings: () => mockGetStoreSettings(),
  updateStoreSettings: (s: unknown) => mockUpdateStoreSettings(s),
  initializeMissingDemoRecords: () => mockInitializeMissingDemoRecords(),
  getActivityLogs: () => mockGetActivityLogs(),
  uploadImageFile: (f: File, folder: string) => mockUploadImageFile(f, folder),
  getReviewsAdmin: () => mockGetReviewsAdmin(),
  moderateReview: (id: string, decision: string) => mockModerateReview(id, decision),
  deleteReview: (id: string) => mockDeleteReview(id),
  getSubscribers: () => mockGetSubscribers(),
  deleteSubscriber: (id: string) => mockDeleteSubscriber(id),
}));

import { AdminDashboard } from '../../src/components/admin/AdminDashboard';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    title: 'Noor Bridal Necklace',
    description: 'Handcrafted heirloom necklace.',
    category: 'jewellery',
    subcategory: 'Necklaces',
    price: 35000,
    sku: 'NF-NBR-01',
    stock: 4,
    images: ['https://example.com/1.jpg', 'https://example.com/2.jpg'],
    imageStoragePaths: ['products/prod-1/a.jpg', 'products/prod-1/b.jpg'],
    status: 'Pending Approval',
    isPublished: false,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    rating: 5,
    reviewCount: 0,
    createdAt: '2026-04-01T00:00:00Z',
  },
];

const SAMPLE_ORDERS: Order[] = [
  {
    id: 'ord-100',
    orderNumber: 'NF-2026-8800',
    userId: 'cust-1',
    isGuest: false,
    customer: {
      fullName: 'Fatima Raza',
      phone: '03001112233',
      whatsapp: '03001112233',
      email: 'fatima@example.com',
    },
    shippingAddress: {
      addressLine: 'Phase 6, DHA',
      city: 'Lahore',
    },
    items: [
      {
        productId: 'prod-1',
        title: 'Noor Bridal Necklace',
        image: 'https://example.com/1.jpg',
        sku: 'NF-NBR-01',
        price: 35000,
        quantity: 1,
      },
    ],
    subtotal: 35000,
    discount: 0,
    deliveryCharges: 0,
    total: 35000,
    paymentMethod: 'cod',
    status: 'Pending',
    createdAt: '2026-04-02T00:00:00Z',
  },
];

const SAMPLE_REVIEWS: Review[] = [
  {
    id: 'rev-1',
    productId: 'prod-1',
    productName: 'Noor Bridal Necklace',
    userId: 'cust-1',
    userName: 'Fatima R.',
    rating: 5,
    comment: 'Exquisite craftsmanship.',
    status: 'pending',
    isApproved: false,
    createdAt: '2026-04-03T00:00:00Z',
  },
];

const SAMPLE_SUBSCRIBERS: Subscriber[] = [
  {
    id: 'sub-hira_example_com',
    email: 'hira@example.com',
    subscribedAt: '2026-04-04T00:00:00Z',
  },
];

describe('AdminDashboard Security, Governance & Zero Native Popups', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.currentUser = null;
    mockAuthState.userProfile = null;
    mockAuthState.isAdmin = false;
    mockAuthState.updateAdminProfile.mockResolvedValue(undefined);
    mockAuthState.requestAdminEmailChange.mockResolvedValue(undefined);
    mockAuthState.sendAdminVerificationEmail.mockResolvedValue(undefined);
    mockGetAllProductsAdmin.mockResolvedValue([...SAMPLE_PRODUCTS]);
    mockGetOrders.mockResolvedValue([...SAMPLE_ORDERS]);
    mockGetCategories.mockResolvedValue([]);
    mockGetBanners.mockResolvedValue([]);
    mockGetCoupons.mockResolvedValue([]);
    mockGetCustomersList.mockResolvedValue([]);
    mockGetReviewsAdmin.mockResolvedValue([...SAMPLE_REVIEWS]);
    mockGetSubscribers.mockResolvedValue([...SAMPLE_SUBSCRIBERS]);
    mockGetStoreSettings.mockResolvedValue({ ...INITIAL_SETTINGS });
    mockGetActivityLogs.mockResolvedValue([]);
    mockSaveProduct.mockResolvedValue(undefined);
    mockDeleteProduct.mockResolvedValue(undefined);
    mockApproveProduct.mockResolvedValue(undefined);
    mockUpdateOrderStatus.mockResolvedValue(undefined);
    mockCancelOrder.mockResolvedValue(undefined);
    mockModerateReview.mockResolvedValue(undefined);
    mockDeleteReview.mockResolvedValue(undefined);
    mockDeleteSubscriber.mockResolvedValue(undefined);
    mockInitializeMissingDemoRecords.mockResolvedValue({ createdCount: 3, skippedCount: 2 });
  });

  it('rejects non-admin accounts on admin login and toggles password visibility cleanly', async () => {
    const user = userEvent.setup();
    mockAuthState.adminSignInWithEmail.mockResolvedValue(false);

    render(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);

    const emailInput = screen.getByPlaceholderText('admin@nafasat.pk');
    const pwdInput = screen.getByPlaceholderText('••••••••');
    expect(pwdInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Toggle password visibility' }));
    expect(pwdInput).toHaveAttribute('type', 'text');

    await user.type(emailInput, 'customer@example.com');
    await user.type(pwdInput, 'CustomerPass123!');
    await user.click(screen.getByRole('button', { name: /Sign In as Administrator/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/does not possess verified administrator credentials/i)
      ).toBeInTheDocument();
    });
  });

  it('blocks already signed-in normal customer accounts and supports refreshing claims or signing out', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = {
      uid: 'cust-99',
      email: 'customer@example.com',
      displayName: 'Customer Patron',
    };
    mockAuthState.isAdmin = false;
    mockAuthState.refreshClaims.mockResolvedValue(false);

    render(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);

    expect(screen.getByText(/Administrator Authentication/i)).toBeInTheDocument();
    expect(screen.getByText(/customer@example\.com/i)).toBeInTheDocument();
    expect(screen.queryByText(/Active Order Value/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Security$/i })).not.toBeInTheDocument();
    expect(mockGetAllProductsAdmin).not.toHaveBeenCalled();
    expect(mockGetOrders).not.toHaveBeenCalled();
    expect(mockGetCustomersList).not.toHaveBeenCalled();
    expect(mockGetSubscribers).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Refresh Admin Verification/i }));
    await waitFor(() => {
      expect(mockAuthState.refreshClaims).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(/refreshed Firebase ID token still lacks the verified administrator claim/i)
      ).toBeInTheDocument();
    });
  });

  it('keeps other admin sections usable when the subscribers list permission is denied', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = { uid: 'admin-uid', email: 'admin@example.com', displayName: 'Admin' };
    mockAuthState.isAdmin = true;
    mockGetSubscribers.mockRejectedValue(new Error('Missing or insufficient permissions.'));

    render(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);

    await waitFor(() => expect(screen.getByText(/Active Order Value/i)).toBeInTheDocument());
    expect(screen.queryByText(/Missing or insufficient permissions/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Subscribers \(/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/administrator token or this collection's Firestore rule/i);
    expect(screen.getByRole('button', { name: /Overview/i })).toBeInTheDocument();
  });

  it('saves administrator profile details from the Security tab', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = { uid: 'admin-uid', email: 'admin@example.com', displayName: 'Old Admin' };
    mockAuthState.userProfile = { uid: 'admin-uid', email: 'admin@example.com', displayName: 'Old Admin', role: 'admin' };
    mockAuthState.isAdmin = true;

    render(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /^Security$/i }));
    await user.clear(screen.getByLabelText(/Administrator Name/i));
    await user.type(screen.getByLabelText(/Administrator Name/i), 'Nafasat Owner');
    await user.type(screen.getByLabelText(/Contact Number/i), '+92 300 8472910');
    await user.click(screen.getByRole('button', { name: /Save Administrator Details/i }));

    await waitFor(() => {
      expect(mockAuthState.updateAdminProfile).toHaveBeenCalledWith('Nafasat Owner', '+92 300 8472910');
      expect(screen.getByText(/account details saved successfully/i)).toBeInTheDocument();
    });
  });

  it('requests an administrator email change only through a verified link', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = { uid: 'admin-uid', email: 'admin@example.com', displayName: 'Admin' };
    mockAuthState.isAdmin = true;

    render(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: /^Security$/i }));
    await user.type(screen.getByLabelText(/New Login Email/i), 'owner@example.com');
    await user.type(screen.getByLabelText(/Password to Confirm Email Change/i), 'CurrentAdminPass123!');
    await user.click(screen.getByRole('button', { name: /Verify New Login Email/i }));

    await waitFor(() => {
      expect(mockAuthState.requestAdminEmailChange).toHaveBeenCalledWith('CurrentAdminPass123!', 'owner@example.com');
      expect(screen.getByText(/login email changes only after that link is confirmed/i)).toBeInTheDocument();
    });
  });

  it('offers email verification to the configured Nafasat admin account before claim refresh', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = {
      uid: 'dTbz2YCJyuVKfvQ7qCoYsjZLPDi2',
      email: 'parusahsan1@gmail.com',
      displayName: 'Nafasat Admin',
      emailVerified: false,
    } as typeof mockAuthState.currentUser;
    mockAuthState.isAdmin = false;

    render(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: /Send Email Verification Link/i }));

    await waitFor(() => {
      expect(mockAuthState.sendAdminVerificationEmail).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Verification email sent/i)).toBeInTheDocument();
    });
  });

  it('excludes cancelled and returned orders from the active order value KPI', async () => {
    mockAuthState.currentUser = { uid: 'admin-uid', email: 'admin@example.com', displayName: 'Admin' };
    mockAuthState.isAdmin = true;
    mockGetOrders.mockResolvedValue([
      { ...SAMPLE_ORDERS[0], total: 35000, status: 'Pending' },
      { ...SAMPLE_ORDERS[0], id: 'ord-cancelled', orderNumber: 'NF-2026-CANCELLED', total: 12000, status: 'Cancelled' },
      { ...SAMPLE_ORDERS[0], id: 'ord-returned', orderNumber: 'NF-2026-RETURNED', total: 8000, status: 'Returned' },
    ]);

    render(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Active Order Value/i)).toBeInTheDocument();
      const orderValueCard = screen.getByText(/Active Order Value/i).parentElement;
      expect(orderValueCard).toHaveTextContent('Rs. 35,000');
      expect(orderValueCard).not.toHaveTextContent('Rs. 55,000');
      expect(screen.getByText(/Excludes cancelled\/returned orders; payments are not reconciled/i)).toBeInTheDocument();
    });
  });

  it('clears admin dashboard UI and returns to login screen on Sign Out Admin', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = {
      uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
      email: 'parusahsan1@gmail.com',
      displayName: 'Admin',
    };
    mockAuthState.isAdmin = true;
    mockAuthState.logout.mockImplementation(async () => {
      mockAuthState.currentUser = null;
      mockAuthState.isAdmin = false;
    });

    const { rerender } = render(
      <AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />
    );

    await waitFor(() => {
      expect(screen.getByText(/Active Order Value/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Sign Out Admin/i }));
    expect(mockAuthState.logout).toHaveBeenCalledTimes(1);

    rerender(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);
    expect(screen.getByText(/Administrator Authentication/i)).toBeInTheDocument();
    expect(screen.queryByText(/Active Order Value/i)).not.toBeInTheDocument();
  });

  it('enforces admin password change validation and re-authentication without window.alert/confirm', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const confirmSpy = vi.spyOn(window, 'confirm').mockImplementation(() => true);

    mockAuthState.currentUser = {
      uid: 'admin-uid',
      email: 'admin@example.com',
      displayName: 'Admin',
    };
    mockAuthState.isAdmin = true;
    mockAuthState.changeAdminPassword.mockResolvedValue(undefined);

    render(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Active Order Value/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^Security$/i }));

    await user.type(screen.getByLabelText(/Current Password/i), 'OldAdminPass123!');
    await user.type(screen.getByLabelText(/New Password \(Minimum 12 Characters\)/i), 'short');
    await user.type(screen.getByLabelText(/Confirm New Password/i), 'short');
    await user.click(screen.getByRole('button', { name: /Update Administrator Password/i }));

    expect(
      screen.getByText(/New password must be at least 12 characters long/i)
    ).toBeInTheDocument();
    expect(mockAuthState.changeAdminPassword).not.toHaveBeenCalled();

    const newPwdInput = screen.getByLabelText(/New Password \(Minimum 12 Characters\)/i);
    const confirmPwdInput = screen.getByLabelText(/Confirm New Password/i);
    await user.clear(newPwdInput);
    await user.clear(confirmPwdInput);
    await user.type(newPwdInput, 'VeryStrongNewPassword!2026');
    await user.type(confirmPwdInput, 'MismatchPassword!2026');
    await user.click(screen.getByRole('button', { name: /Update Administrator Password/i }));
    expect(
      screen.getByText(/New password and confirmation do not match/i)
    ).toBeInTheDocument();

    await user.clear(confirmPwdInput);
    await user.type(confirmPwdInput, 'VeryStrongNewPassword!2026');
    await user.click(screen.getByRole('button', { name: /Update Administrator Password/i }));

    await waitFor(() => {
      expect(mockAuthState.changeAdminPassword).toHaveBeenCalledWith(
        'OldAdminPass123!',
        'VeryStrongNewPassword!2026'
      );
      expect(screen.getByText(/Administrator password updated securely/i)).toBeInTheDocument();
    });

    expect(alertSpy).not.toHaveBeenCalled();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('reorders product images, deletes via in-app dialog, moderates reviews, and manages subscribers', async () => {
    const user = userEvent.setup();
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const confirmSpy = vi.spyOn(window, 'confirm').mockImplementation(() => true);

    mockAuthState.currentUser = {
      uid: 'admin-uid',
      email: 'admin@example.com',
      displayName: 'Admin',
    };
    mockAuthState.isAdmin = true;

    render(<AdminDashboard isOpen={true} onClose={vi.fn()} onRefreshStore={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText(/Active Order Value/i)).toBeInTheDocument();
    });

    // 1. Products: Edit and reorder image 0 -> right, verify imageStoragePaths swaps too
    await user.click(screen.getByRole('button', { name: /Products/i }));
    await user.click(screen.getByTitle('Edit Product'));
    const rightArrow = screen.getAllByRole('button', { name: '→' })[0];
    await user.click(rightArrow);
    await user.click(screen.getByRole('button', { name: /Save Product/i }));

    await waitFor(() => {
      expect(mockSaveProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          images: ['https://example.com/2.jpg', 'https://example.com/1.jpg'],
          imageStoragePaths: ['products/prod-1/b.jpg', 'products/prod-1/a.jpg'],
        })
      );
    });

    // Delete via in-app alertdialog
    await user.click(screen.getByTitle('Delete Product'));
    const delDialog = screen.getByRole('alertdialog', { name: 'Delete Product' });
    await user.click(within(delDialog).getByRole('button', { name: 'Delete Product' }));
    await waitFor(() => {
      expect(mockDeleteProduct).toHaveBeenCalledWith('prod-1');
    });

    // 2. Reviews Moderation tab
    await user.click(screen.getByRole('button', { name: /Reviews/i }));
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      expect(mockModerateReview).toHaveBeenCalledWith('rev-1', 'approved');
    });

    // 3. Subscribers tab
    await user.click(screen.getByRole('button', { name: /Subscribers/i }));
    expect(screen.getByText('hira@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove' }));
    const subDialog = screen.getByRole('alertdialog', { name: 'Remove Subscriber' });
    await user.click(within(subDialog).getByRole('button', { name: 'Remove Subscriber' }));
    await waitFor(() => {
      expect(mockDeleteSubscriber).toHaveBeenCalledWith('sub-hira_example_com');
    });

    // 4. Orders tab -> manual courier reference + cancel order
    await user.click(screen.getByRole('button', { name: /Orders/i }));
    await user.click(screen.getByRole('button', { name: /Details & Invoice/i }));
    const trackingInput = screen.getByLabelText('Manual Courier Tracking Reference');
    await user.type(trackingInput, 'LEOPARDS-9901');
    await user.click(screen.getByRole('button', { name: 'Save Reference' }));
    await waitFor(() => {
      expect(mockUpdateOrderStatus).toHaveBeenCalledWith(
        'ord-100',
        'Pending',
        'LEOPARDS-9901'
      );
    });

    await user.click(screen.getByRole('button', { name: 'Close' }));

    // Demo data initialization remains a development-only tool and is not part of the production UI.

    expect(alertSpy).not.toHaveBeenCalled();
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
