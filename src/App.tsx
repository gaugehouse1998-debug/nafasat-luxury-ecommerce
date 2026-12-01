import React, { useState, useEffect } from 'react';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { testConnection } from './firebase';
import { isPreviewHost, logSafeDiagnostic } from './utils/diagnostics';
import {
  Product,
  CategoryItem,
  Banner,
  Review,
  StoreSettings,
  ProductCategory,
} from './types';
import {
  getProducts,
  getCategories,
  getBanners,
  getReviews,
  getStoreSettings,
} from './services/storeService';
import {
  INITIAL_SETTINGS,
  INITIAL_CATEGORIES,
  INITIAL_BANNERS,
} from './data/initialData';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { HeroBanner } from './components/home/HeroBanner';
import { ShopByCategory } from './components/home/ShopByCategory';
import { ExclusiveCollection } from './components/home/ExclusiveCollection';
import { ReviewsSection } from './components/home/ReviewsSection';
import { NewsletterSection } from './components/home/NewsletterSection';
import { ProductGrid } from './components/product/ProductGrid';
import { ProductDetailModal } from './components/product/ProductDetailModal';
import { CartDrawer } from './components/cart/CartDrawer';
import { CheckoutModal } from './components/checkout/CheckoutModal';
import { AccountModal } from './components/account/AccountModal';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { SearchModal } from './components/common/SearchModal';
import { WhatsAppButton } from './components/common/WhatsAppButton';

function MainApp() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>(INITIAL_CATEGORIES);
  const [banners, setBanners] = useState<Banner[]>(INITIAL_BANNERS);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [storeLoadError, setStoreLoadError] = useState('');
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const previewOnly = isPreviewHost();

  // Filter & Navigation state
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'all'>('all');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | undefined>(undefined);
  const [specialFilter, setSpecialFilter] = useState<'new' | 'sale' | undefined>(undefined);

  // Modals & Panels
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  useEffect(() => {
    void testConnection();
    void loadAllData();

    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadAllData = async () => {
    setStoreLoadError('');
    setIsOffline(typeof navigator !== 'undefined' ? navigator.onLine === false : false);
    try {
      const [fetchedProducts, fetchedCategories, fetchedBanners, fetchedReviews, fetchedSettings] =
        await Promise.all([
          getProducts(),
          getCategories(),
          getBanners(),
          getReviews(),
          getStoreSettings(),
        ]);

      setProducts(fetchedProducts);
      if (fetchedCategories.length > 0) setCategories(fetchedCategories);
      if (fetchedBanners.length > 0) setBanners(fetchedBanners);
      setReviews(fetchedReviews);
      if (fetchedSettings) setSettings(fetchedSettings);
    } catch (err: unknown) {
      logSafeDiagnostic('Storefront catalog sync interrupted', err);
      setStoreLoadError(
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'You appear to be offline. Live catalog synchronization is paused until your connection returns.'
          : 'Firebase catalog service is temporarily unavailable. Please retry in a moment.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectCategory = (cat: ProductCategory | 'all', subcat?: string) => {
    setSelectedCategory(cat);
    setSelectedSubcategory(subcat);
    setSpecialFilter(undefined);
    const catalogEl = document.getElementById('catalog-section');
    if (catalogEl) {
      catalogEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectFilter = (type: 'new' | 'sale') => {
    setSelectedCategory('all');
    setSelectedSubcategory(undefined);
    setSpecialFilter(type);
    const catalogEl = document.getElementById('catalog-section');
    if (catalogEl) {
      catalogEl.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#24211F] flex flex-col justify-between selection:bg-[#C5A46D] selection:text-white overflow-x-hidden">
      <Header
        settings={settings}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenAccount={() => setIsAccountOpen(true)}
        onOpenAdmin={() => setIsAdminOpen(true)}
        onSelectCategory={handleSelectCategory}
        onSelectFilter={handleSelectFilter}
      />

      <main className="flex-1">
        {previewOnly && (
          <div
            role="status"
            className="bg-[#24211F] text-[#FAF8F3] border-b border-[#C5A46D]/40 px-4 py-2 text-center text-xs"
          >
            Visual Preview Mode: Checkout, patron accounts, and commercial orders are disabled on GitHub Pages and hosted exclusively on our official production storefront.
          </div>
        )}

        {isOffline && (
          <div
            role="status"
            className="bg-stone-100 border-b border-[#E8E1D8] px-4 py-2.5 text-center text-xs text-[#24211F] flex items-center justify-center gap-3"
          >
            <span>Offline mode detected. Reconnect to load live inventory and pricing.</span>
            <button
              type="button"
              onClick={loadAllData}
              className="underline font-semibold hover:text-[#C5A46D]"
            >
              Retry
            </button>
          </div>
        )}

        {!isOffline && storeLoadError && (
          <div
            role="alert"
            className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center text-xs text-amber-900 flex items-center justify-center gap-3"
          >
            <span>{storeLoadError}</span>
            <button
              type="button"
              onClick={loadAllData}
              className="underline font-semibold hover:text-[#24211F]"
            >
              Retry
            </button>
          </div>
        )}

        <HeroBanner
          banners={banners}
          onShopNow={() => handleSelectFilter('new')}
          onExplore={() => handleSelectCategory('all')}
        />

        <ShopByCategory
          categories={categories}
          onSelectCategory={(cat) => handleSelectCategory(cat)}
        />

        <ProductGrid
          products={products}
          isLoading={isLoading}
          currentCategory={selectedCategory}
          currentSubcategory={selectedSubcategory}
          specialFilter={specialFilter}
          onSelectCategory={handleSelectCategory}
          onOpenProductDetail={(p) => setDetailProduct(p)}
        />

        <ExclusiveCollection
          products={products}
          onOpenDetail={(p) => setDetailProduct(p)}
          onExploreSale={() => handleSelectFilter('sale')}
        />

        <ReviewsSection reviews={reviews} />

        <NewsletterSection />
      </main>

      <Footer settings={settings} onSelectCategory={handleSelectCategory} />

      <WhatsAppButton whatsappNumber={settings.whatsappNumber} />

      <CartDrawer onProceedToCheckout={() => setIsCheckoutOpen(true)} />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        products={products}
        onSelectProduct={(p) => setDetailProduct(p)}
      />

      <ProductDetailModal
        product={detailProduct}
        allProducts={products}
        onClose={() => setDetailProduct(null)}
        onSelectProduct={(p) => setDetailProduct(p)}
        onDirectCheckout={() => setIsCheckoutOpen(true)}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        settings={settings}
        onOrderCompleted={() => {
          loadAllData();
        }}
      />

      <AccountModal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        allProducts={products}
        onOpenProduct={(p) => setDetailProduct(p)}
      />

      <AdminDashboard
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        onRefreshStore={loadAllData}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <WishlistProvider>
          <MainApp />
        </WishlistProvider>
      </CartProvider>
    </AuthProvider>
  );
}
