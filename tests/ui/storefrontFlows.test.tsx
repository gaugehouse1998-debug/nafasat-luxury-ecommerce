import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { INITIAL_SETTINGS } from '../../src/data/initialData';
import { Product, Order, StoreSettings } from '../../src/types';

const mockAuthState = {
  currentUser: null as { uid: string; email: string; displayName: string } | null,
  userProfile: null as {
    uid: string;
    email: string;
    displayName: string;
    phoneNumber?: string;
    role: 'customer' | 'admin';
    addresses?: Array<{
      id: string;
      fullName: string;
      phone: string;
      addressLine: string;
      city: string;
      postalCode?: string;
    }>;
  } | null,
  isAdmin: false,
  isLoading: false,
  signUpWithEmail: vi.fn(),
  signInWithEmail: vi.fn(),
  adminSignInWithEmail: vi.fn(),
  changeAdminPassword: vi.fn(),
  refreshClaims: vi.fn(),
  sendResetEmail: vi.fn(),
  logout: vi.fn(),
  refreshProfile: vi.fn(),
};

vi.mock('../../src/context/AuthContext', () => ({
  useAuth: () => mockAuthState,
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const mockGetStoreSettings = vi.fn();
const mockGetCoupons = vi.fn();
const mockGetProductReviews = vi.fn();
const mockAddReview = vi.fn();
const mockCreateSecureOrder = vi.fn();
const mockGetUserWishlist = vi.fn();
const mockSaveUserWishlist = vi.fn();
const mockGetUserOrders = vi.fn();
const mockSaveUserProfile = vi.fn();
const mockSubscribeNewsletter = vi.fn();

vi.mock('../../src/services/storeService', () => ({
  getStoreSettings: () => mockGetStoreSettings(),
  getCoupons: () => mockGetCoupons(),
  getProductReviews: (id: string) => mockGetProductReviews(id),
  addReview: (rev: unknown) => mockAddReview(rev),
  createSecureOrder: (payload: unknown, user: unknown) =>
    mockCreateSecureOrder(payload, user),
  getUserWishlist: (uid: string) => mockGetUserWishlist(uid),
  saveUserWishlist: (uid: string, ids: string[]) => mockSaveUserWishlist(uid, ids),
  getUserOrders: (uid: string) => mockGetUserOrders(uid),
  saveUserProfile: (p: unknown) => mockSaveUserProfile(p),
  subscribeNewsletter: (email: string) => mockSubscribeNewsletter(email),
}));

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

import { CartProvider, useCart } from '../../src/context/CartContext';
import { WishlistProvider, useWishlist } from '../../src/context/WishlistContext';
import { Header } from '../../src/components/layout/Header';
import { ProductGrid } from '../../src/components/product/ProductGrid';
import { ProductDetailModal } from '../../src/components/product/ProductDetailModal';
import { CheckoutModal } from '../../src/components/checkout/CheckoutModal';
import { AccountModal } from '../../src/components/account/AccountModal';
import { NewsletterSection } from '../../src/components/home/NewsletterSection';

const PUBLISHED_RING: Product = {
  id: 'p-pub-1',
  title: 'Shahi Kundan Choker',
  description: '22K gold-plated kundan necklace set.',
  category: 'jewellery',
  subcategory: 'Necklaces',
  price: 24000,
  discountPrice: 19500,
  sku: 'NF-KDN-01',
  stock: 5,
  images: ['https://example.com/kundan.jpg'],
  sizes: ['Standard', 'Adjustable'],
  colors: ['Antique Gold'],
  status: 'Approved',
  isPublished: true,
  isFeatured: true,
  isBestSeller: false,
  isNewArrival: true,
  rating: 4.9,
  reviewCount: 4,
  createdAt: '2026-03-01T00:00:00Z',
};

const DRAFT_PRODUCT: Product = {
  ...PUBLISHED_RING,
  id: 'p-draft-2',
  title: 'Hidden Unapproved Bangle',
  sku: 'NF-DRF-02',
  status: 'Draft',
  isPublished: false,
};

function renderWithStoreProviders(ui: React.ReactNode) {
  return render(
    <CartProvider>
      <WishlistProvider>{ui}</WishlistProvider>
    </CartProvider>
  );
}

describe('Storefront Customer Flows & UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    mockAuthState.currentUser = null;
    mockAuthState.userProfile = null;
    mockAuthState.isAdmin = false;
    mockGetStoreSettings.mockResolvedValue({ ...INITIAL_SETTINGS });
    mockGetCoupons.mockResolvedValue([]);
    mockGetProductReviews.mockResolvedValue([]);
    mockGetUserWishlist.mockResolvedValue([]);
    mockSaveUserWishlist.mockResolvedValue(undefined);
    mockGetUserOrders.mockResolvedValue([]);
    mockSaveUserProfile.mockResolvedValue(undefined);
    mockSubscribeNewsletter.mockResolvedValue(true);
  });

  it('Header navigates categories, special filters, and opens search, account, admin, and mobile drawer', async () => {
    const user = userEvent.setup();
    const onOpenSearch = vi.fn();
    const onOpenAccount = vi.fn();
    const onOpenAdmin = vi.fn();
    const onSelectCategory = vi.fn();
    const onSelectFilter = vi.fn();

    renderWithStoreProviders(
      <Header
        settings={INITIAL_SETTINGS}
        onOpenSearch={onOpenSearch}
        onOpenAccount={onOpenAccount}
        onOpenAdmin={onOpenAdmin}
        onSelectCategory={onSelectCategory}
        onSelectFilter={onSelectFilter}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Jewellery' }));
    expect(onSelectCategory).toHaveBeenCalledWith('jewellery', undefined);

    await user.click(screen.getByRole('button', { name: 'Sale' }));
    expect(onSelectFilter).toHaveBeenCalledWith('sale');

    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(onOpenSearch).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Account' }));
    expect(onOpenAccount).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Admin Portal' }));
    expect(onOpenAdmin).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Toggle Navigation Menu' }));
    expect(screen.getByText('Sale & Promotions')).toBeInTheDocument();
  });

  it('ProductGrid shows loading state, honest empty state, and filters out unapproved/unpublished items', async () => {
    const { rerender } = renderWithStoreProviders(
      <ProductGrid
        products={[]}
        isLoading={true}
        currentCategory="all"
        onSelectCategory={vi.fn()}
        onOpenProductDetail={vi.fn()}
      />
    );
    expect(screen.getByLabelText('Loading catalogue creations')).toBeInTheDocument();

    rerender(
      <CartProvider>
        <WishlistProvider>
          <ProductGrid
            products={[]}
            isLoading={false}
            currentCategory="all"
            onSelectCategory={vi.fn()}
            onOpenProductDetail={vi.fn()}
          />
        </WishlistProvider>
      </CartProvider>
    );
    expect(screen.getByText('No creations published in catalogue yet')).toBeInTheDocument();

    rerender(
      <CartProvider>
        <WishlistProvider>
          <ProductGrid
            products={[PUBLISHED_RING, DRAFT_PRODUCT]}
            isLoading={false}
            currentCategory="all"
            onSelectCategory={vi.fn()}
            onOpenProductDetail={vi.fn()}
          />
        </WishlistProvider>
      </CartProvider>
    );
    expect(screen.getByText('Shahi Kundan Choker')).toBeInTheDocument();
    expect(screen.queryByText('Hidden Unapproved Bangle')).not.toBeInTheDocument();
  });

  it('ProductDetailModal gates reviews on sign-in and submits pending review when signed in', async () => {
    const user = userEvent.setup();
    const onDirectCheckout = vi.fn();

    const { rerender } = renderWithStoreProviders(
      <ProductDetailModal
        product={PUBLISHED_RING}
        onClose={vi.fn()}
        allProducts={[PUBLISHED_RING]}
        onSelectProduct={vi.fn()}
        onDirectCheckout={onDirectCheckout}
      />
    );

    await user.click(screen.getByRole('button', { name: /Client Reviews/i }));
    expect(
      screen.getByText(/Please sign in to your Nafasat patron account to submit a verified review/i)
    ).toBeInTheDocument();

    mockAuthState.currentUser = {
      uid: 'cust-1',
      email: 'zainab@example.com',
      displayName: 'Zainab',
    };
    mockAddReview.mockResolvedValue({
      id: 'rev-1',
      status: 'pending',
      isApproved: false,
    });

    rerender(
      <CartProvider>
        <WishlistProvider>
          <ProductDetailModal
            product={PUBLISHED_RING}
            onClose={vi.fn()}
            allProducts={[PUBLISHED_RING]}
            onSelectProduct={vi.fn()}
            onDirectCheckout={onDirectCheckout}
          />
        </WishlistProvider>
      </CartProvider>
    );

    await user.type(
      screen.getByPlaceholderText(/Share your experience/i),
      'Exceptional kundan finishing and velvet box!'
    );
    await user.click(screen.getByRole('button', { name: /Submit Review/i }));

    await waitFor(() => {
      expect(mockAddReview).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: 'p-pub-1',
          userId: 'cust-1',
          comment: 'Exceptional kundan finishing and velvet box!',
        })
      );
      expect(screen.getByText(/will appear once approved by our moderator/i)).toBeInTheDocument();
    });
  });

  it('does not ship unverified bank or mobile-wallet details in default store settings', () => {
    expect(INITIAL_SETTINGS.bankDetails).toBe('');
    expect(INITIAL_SETTINGS.easypaisaDetails).toBe('');
    expect(INITIAL_SETTINGS.jazzcashDetails).toBe('');
  });

  it('CheckoutModal enforces auth gate, adapts to disabled COD, blocks when 0 payment channels enabled, and prevents double submit', async () => {
    const user = userEvent.setup();

    const CartSeedAndCheckout: React.FC<{ customSettings: StoreSettings }> = ({
      customSettings,
    }) => {
      const { addToCart } = useCart();
      return (
        <div>
          <button onClick={() => addToCart(PUBLISHED_RING, 1, 'Standard', 'Antique Gold')}>
            SeedBag
          </button>
          <CheckoutModal
            isOpen={true}
            onClose={vi.fn()}
            settings={customSettings}
          />
        </div>
      );
    };

    // Case 1: unauthenticated customer sees patron sign-in/register prompt
    const { rerender } = renderWithStoreProviders(
      <CartSeedAndCheckout customSettings={INITIAL_SETTINGS} />
    );
    await user.click(screen.getByText('SeedBag'));
    expect(
      screen.getByText(/Please sign in or create your Nafasat account to complete your order/i)
    ).toBeInTheDocument();

    // Case 2: authenticated customer, COD disabled, only Bank Transfer enabled
    mockAuthState.currentUser = {
      uid: 'cust-1',
      email: 'zainab@example.com',
      displayName: 'Zainab',
    };
    const bankOnlySettings: StoreSettings = {
      ...INITIAL_SETTINGS,
      codEnabled: false,
      bankTransferEnabled: true,
      bankDetails: 'Verified test account details',
      easypaisaEnabled: false,
      jazzcashEnabled: false,
    };

    let resolveOrder!: (order: Order) => void;
    mockCreateSecureOrder.mockImplementation(
      () =>
        new Promise<Order>((resolve) => {
          resolveOrder = resolve;
        })
    );

    rerender(
      <CartProvider>
        <WishlistProvider>
          <CartSeedAndCheckout customSettings={bankOnlySettings} />
        </WishlistProvider>
      </CartProvider>
    );

    const bankRadio = screen.getByRole('radio');
    expect(bankRadio).toBeChecked();

    await user.type(screen.getByPlaceholderText('e.g. Mahnoor Tariq'), 'Zainab Khan');
    await user.type(screen.getByPlaceholderText('03XX-XXXXXXX'), '03001234567');
    await user.type(
      screen.getByPlaceholderText(/House \/ Apartment/i),
      'House 14, Street 6, Gulberg III'
    );

    const submitBtn = screen.getByRole('button', { name: /Place Luxury Order/i });
    await user.click(submitBtn);
    await user.click(submitBtn); // Double-click while in flight

    expect(mockCreateSecureOrder).toHaveBeenCalledTimes(1);
    expect(mockCreateSecureOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        paymentMethod: 'bank_transfer',
        idempotencyKey: expect.any(String),
      }),
      expect.objectContaining({ uid: 'cust-1' })
    );

    resolveOrder({
      id: 'ord-1',
      orderNumber: 'NF-2026-9001',
      userId: 'cust-1',
      isGuest: false,
      customer: {
        fullName: 'Zainab Khan',
        phone: '03001234567',
        whatsapp: '03001234567',
        email: 'zainab@example.com',
      },
      shippingAddress: {
        addressLine: 'House 14, Street 6, Gulberg III',
        city: 'Lahore',
      },
      items: [
        {
          productId: 'p-pub-1',
          title: 'Shahi Kundan Choker',
          image: 'https://example.com/kundan.jpg',
          sku: 'NF-KDN-01',
          price: 19500,
          quantity: 1,
        },
      ],
      subtotal: 19500,
      discount: 0,
      deliveryCharges: 0,
      total: 19500,
      paymentMethod: 'bank_transfer',
      status: 'Pending',
      createdAt: new Date().toISOString(),
    });

    await waitFor(() => {
      expect(screen.getByText('Order #NF-2026-9001')).toBeInTheDocument();
    });
  });

  it('CheckoutModal disables checkout when enabled manual payment channels have no payment instructions', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = {
      uid: 'cust-1',
      email: 'zainab@example.com',
      displayName: 'Zainab',
    };

    const CartSeedAndCheckout: React.FC<{ customSettings: StoreSettings }> = ({
      customSettings,
    }) => {
      const { addToCart } = useCart();
      return (
        <div>
          <button onClick={() => addToCart(PUBLISHED_RING, 1, 'Standard', 'Antique Gold')}>
            SeedBag
          </button>
          <CheckoutModal
            isOpen={true}
            onClose={vi.fn()}
            settings={customSettings}
          />
        </div>
      );
    };

    const noPaymentSettings: StoreSettings = {
      ...INITIAL_SETTINGS,
      codEnabled: false,
      // The payment channel is toggled on, but it must remain unavailable without verified instructions.
      bankTransferEnabled: true,
      easypaisaEnabled: false,
      jazzcashEnabled: false,
    };

    renderWithStoreProviders(
      <CartSeedAndCheckout customSettings={noPaymentSettings} />
    );
    await user.click(screen.getByText('SeedBag'));

    expect(
      screen.getByText(/No payment methods are currently enabled for online checkout/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Place Luxury Order/i })).toBeDisabled();
  });

  it('WishlistContext syncs per-user wishlist with Firestore', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = {
      uid: 'cust-99',
      email: 'noor@example.com',
      displayName: 'Noor',
    };
    mockGetUserWishlist.mockResolvedValue(['p-pub-1']);

    const WishlistProbe: React.FC = () => {
      const { wishlist, toggleWishlist } = useWishlist();
      return (
        <div>
          <div data-testid="wishlist">{wishlist.join(',')}</div>
          <button onClick={() => toggleWishlist('p-second')}>ToggleSecond</button>
        </div>
      );
    };

    render(
      <WishlistProvider>
        <WishlistProbe />
      </WishlistProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('wishlist').textContent).toContain('p-pub-1');
    });

    await user.click(screen.getByText('ToggleSecond'));
    await waitFor(() => {
      expect(mockSaveUserWishlist).toHaveBeenCalledWith('cust-99', ['p-pub-1', 'p-second']);
    });
  });

  it('keeps customer wishlists isolated when accounts change on the same browser', async () => {
    mockAuthState.currentUser = {
      uid: 'customer-a',
      email: 'a@example.com',
      displayName: 'Customer A',
    };
    mockGetUserWishlist.mockImplementation(async (uid: string) =>
      uid === 'customer-a' ? ['private-a'] : ['private-b']
    );

    const WishlistProbe: React.FC = () => {
      const { wishlist } = useWishlist();
      return <div data-testid="account-wishlist">{wishlist.join(',')}</div>;
    };

    const { rerender } = render(
      <WishlistProvider>
        <WishlistProbe />
      </WishlistProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('account-wishlist')).toHaveTextContent('private-a');
    });

    mockAuthState.currentUser = {
      uid: 'customer-b',
      email: 'b@example.com',
      displayName: 'Customer B',
    };
    rerender(
      <WishlistProvider>
        <WishlistProbe />
      </WishlistProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('account-wishlist')).toHaveTextContent('private-b');
      expect(screen.getByTestId('account-wishlist')).not.toHaveTextContent('private-a');
    });

    mockAuthState.currentUser = null;
    rerender(
      <WishlistProvider>
        <WishlistProbe />
      </WishlistProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('account-wishlist')).toBeEmptyDOMElement();
    });
  });

  it('does not let a previous account order request overwrite the next customer session', async () => {
    const makeOrder = (userId: string, orderNumber: string) =>
      ({
        id: orderNumber,
        orderNumber,
        userId,
        isGuest: false,
        customer: {
          fullName: userId,
          phone: '03001234567',
          whatsapp: '03001234567',
          email: `${userId}@example.com`,
        },
        shippingAddress: { addressLine: 'Lahore', city: 'Lahore' },
        items: [
          {
            productId: 'p-pub-1',
            title: 'Shahi Kundan Choker',
            image: 'https://example.com/kundan.jpg',
            sku: 'NF-KDN-01',
            price: 19500,
            quantity: 1,
          },
        ],
        subtotal: 19500,
        discount: 0,
        deliveryCharges: 0,
        total: 19500,
        paymentMethod: 'cod',
        status: 'Pending',
        createdAt: '2026-04-01T00:00:00Z',
      }) as Order;

    let resolvePreviousOrders!: (orders: Order[]) => void;
    mockAuthState.currentUser = {
      uid: 'customer-a',
      email: 'a@example.com',
      displayName: 'Customer A',
    };
    mockAuthState.userProfile = {
      uid: 'customer-a',
      email: 'a@example.com',
      displayName: 'Customer A',
      role: 'customer',
      addresses: [],
    };
    mockGetUserOrders.mockImplementation((uid: string) =>
      uid === 'customer-a'
        ? new Promise<Order[]>((resolve) => {
            resolvePreviousOrders = resolve;
          })
        : Promise.resolve([makeOrder(uid, 'B-ORDER-200')])
    );

    const account = (
      <AccountModal
        isOpen={true}
        onClose={vi.fn()}
        allProducts={[]}
        onOpenProduct={vi.fn()}
      />
    );
    const { rerender } = renderWithStoreProviders(account);

    await waitFor(() => {
      expect(mockGetUserOrders).toHaveBeenCalledWith('customer-a');
    });

    mockAuthState.currentUser = {
      uid: 'customer-b',
      email: 'b@example.com',
      displayName: 'Customer B',
    };
    mockAuthState.userProfile = {
      uid: 'customer-b',
      email: 'b@example.com',
      displayName: 'Customer B',
      role: 'customer',
      addresses: [],
    };
    rerender(
      <CartProvider>
        <WishlistProvider>{account}</WishlistProvider>
      </CartProvider>
    );

    expect(await screen.findByText('#B-ORDER-200')).toBeInTheDocument();
    resolvePreviousOrders([makeOrder('customer-a', 'A-ORDER-100')]);

    await waitFor(() => {
      expect(screen.getByText('#B-ORDER-200')).toBeInTheDocument();
      expect(screen.queryByText('#A-ORDER-100')).not.toBeInTheDocument();
    });
  });

  it('clears a previous sign-in error when switching to account registration', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = null;
    mockAuthState.signInWithEmail.mockRejectedValueOnce(
      new Error('Invalid email or password. Verify your credentials and try again.')
    );

    renderWithStoreProviders(
      <AccountModal
        isOpen={true}
        onClose={vi.fn()}
        allProducts={[]}
        onOpenProduct={vi.fn()}
      />
    );

    await user.type(screen.getByPlaceholderText('patron@gmail.com'), 'newpatron@example.com');
    await user.type(screen.getByPlaceholderText('••••••••'), 'correct-password');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByText(/Invalid email or password/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Create one' }));

    expect(screen.getByText('Create Patron Account')).toBeInTheDocument();
    expect(screen.queryByText(/Invalid email or password/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Register Account' })).toBeInTheDocument();
  });

  it('AccountModal renders order history, wishlist, profile update, and NewsletterSection validates and subscribes', async () => {
    const user = userEvent.setup();
    mockAuthState.currentUser = {
      uid: 'cust-1',
      email: 'zainab@example.com',
      displayName: 'Zainab',
    };
    mockAuthState.userProfile = {
      uid: 'cust-1',
      email: 'zainab@example.com',
      displayName: 'Zainab',
      role: 'customer',
      addresses: [],
    };
    mockGetUserOrders.mockResolvedValue([
      {
        id: 'ord-1',
        orderNumber: 'NF-2026-1001',
        userId: 'cust-1',
        isGuest: false,
        customer: {
          fullName: 'Zainab',
          phone: '03001234567',
          whatsapp: '03001234567',
          email: 'zainab@example.com',
        },
        shippingAddress: { addressLine: 'DHA', city: 'Lahore' },
        items: [
          {
            productId: 'p-pub-1',
            title: 'Shahi Kundan Choker',
            image: 'https://example.com/kundan.jpg',
            sku: 'NF-KDN-01',
            price: 19500,
            quantity: 1,
          },
        ],
        subtotal: 19500,
        discount: 0,
        deliveryCharges: 0,
        total: 19500,
        paymentMethod: 'cod',
        status: 'Shipped',
        trackingNumber: 'TCS-7788',
        createdAt: '2026-04-01T00:00:00Z',
      },
    ]);

    renderWithStoreProviders(
      <>
        <AccountModal
          isOpen={true}
          onClose={vi.fn()}
          allProducts={[PUBLISHED_RING]}
          onOpenProduct={vi.fn()}
        />
        <NewsletterSection />
      </>
    );

    const dialog = screen.getByRole('dialog', { name: 'Patron Account Portal' });
    await waitFor(() => {
      expect(within(dialog).getByText('#NF-2026-1001')).toBeInTheDocument();
    });

    await user.click(within(dialog).getByText('#NF-2026-1001'));
    expect(within(dialog).getByText(/TCS-7788/)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Addresses & Profile/i }));
    await user.click(within(dialog).getByRole('button', { name: /Save Profile Changes/i }));
    await waitFor(() => {
      expect(mockSaveUserProfile).toHaveBeenCalledTimes(1);
    });

    const emailInput = screen.getByLabelText('Newsletter email address');
    fireEvent.change(emailInput, { target: { value: 'patron@example.com' } });
    await user.click(screen.getByRole('button', { name: 'Subscribe' }));

    await waitFor(() => {
      expect(mockSubscribeNewsletter).toHaveBeenCalledWith('patron@example.com');
      expect(
        screen.getByText(/Thank you for joining the Nafasat Inner Circle list/i)
      ).toBeInTheDocument();
    });
  });
});
