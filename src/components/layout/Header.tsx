import React, { useState } from 'react';
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useAuth } from '../../context/AuthContext';
import { StoreSettings, ProductCategory } from '../../types';

interface HeaderProps {
  settings: StoreSettings;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
  onOpenAdmin: () => void;
  onSelectCategory: (cat: ProductCategory | 'all', subcat?: string) => void;
  onSelectFilter: (type: 'new' | 'sale') => void;
}

export const Header: React.FC<HeaderProps> = ({
  settings,
  onOpenSearch,
  onOpenAccount,
  onOpenAdmin,
  onSelectCategory,
  onSelectFilter,
}) => {
  const { cartCount, setIsCartDrawerOpen } = useCart();
  const { wishlistCount } = useWishlist();
  const { currentUser, isAdmin } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  const jewellerySubcats = [
    'Rings',
    'Necklaces',
    'Earrings',
    'Bracelets',
    'Bangles',
    'Jewellery Sets',
    'Pendants',
  ];
  const skincareSubcats = [
    'Face Wash',
    'Serums',
    'Moisturizers',
    'Sunscreen',
    'Face Masks',
    'Body Care',
    'Beauty Essentials',
  ];
  const clothingSubcats = [
    'Two Piece Suits',
    'Three Piece Suits',
    'Eastern Wear',
    'Formal Wear',
    'Dresses',
    'Casual Wear',
    'Western Wear',
    'Tops',
  ];

  const handleNavClick = (cat: ProductCategory | 'all', subcat?: string) => {
    onSelectCategory(cat, subcat);
    setActiveDropdown(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 600, behavior: 'smooth' });
  };

  const handleSpecialNav = (type: 'new' | 'sale') => {
    onSelectFilter(type);
    setActiveDropdown(null);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 600, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E8E1D8] transition-all">
      {/* Announcement Bar */}
      {settings.announcementBarEnabled && settings.announcementBarText && (
        <div className="bg-[#24211F] text-[#FAF8F3] text-xs py-2 px-4 text-center tracking-widest uppercase font-medium flex items-center justify-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#C5A46D] animate-pulse" />
          <span>{settings.announcementBarText}</span>
          <Sparkles className="w-3.5 h-3.5 text-[#C5A46D] animate-pulse" />
        </div>
      )}

      {/* Main Header Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Mobile menu button */}
          <div className="flex items-center lg:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-[#24211F] hover:text-[#C5A46D] transition"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

          {/* Desktop Left Navigation */}
          <nav className="hidden lg:flex items-center space-x-7">
            <button
              onClick={() => handleNavClick('all')}
              className="text-xs uppercase tracking-widest font-medium text-[#24211F] hover:text-[#C5A46D] transition py-2"
            >
              Home
            </button>

            {/* Jewellery dropdown */}
            <div
              className="relative group py-2"
              onMouseEnter={() => setActiveDropdown('jewellery')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                onClick={() => handleNavClick('jewellery')}
                className="flex items-center gap-1 text-xs uppercase tracking-widest font-medium text-[#24211F] group-hover:text-[#C5A46D] transition"
              >
                Jewellery
                <ChevronDown className="w-3 h-3 text-[#77716A] group-hover:text-[#C5A46D] transition-transform group-hover:rotate-180" />
              </button>
              {activeDropdown === 'jewellery' && (
                <div className="absolute top-full left-0 w-56 bg-white border border-[#E8E1D8] shadow-xl py-3 rounded-none animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-1 text-[10px] uppercase font-semibold text-[#C5A46D] tracking-widest border-b border-[#FAF8F3] mb-1">
                    Fine Jewellery
                  </div>
                  {jewellerySubcats.map((sub) => (
                    <button
                      key={sub}
                      onClick={() => handleNavClick('jewellery', sub)}
                      className="block w-full text-left px-4 py-2 text-xs text-[#24211F] hover:bg-[#FAF8F3] hover:text-[#C5A46D] transition"
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Skincare dropdown */}
            <div
              className="relative group py-2"
              onMouseEnter={() => setActiveDropdown('skincare')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                onClick={() => handleNavClick('skincare')}
                className="flex items-center gap-1 text-xs uppercase tracking-widest font-medium text-[#24211F] group-hover:text-[#C5A46D] transition"
              >
                Skincare
                <ChevronDown className="w-3 h-3 text-[#77716A] group-hover:text-[#C5A46D] transition-transform group-hover:rotate-180" />
              </button>
              {activeDropdown === 'skincare' && (
                <div className="absolute top-full left-0 w-56 bg-white border border-[#E8E1D8] shadow-xl py-3 rounded-none animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-1 text-[10px] uppercase font-semibold text-[#C5A46D] tracking-widest border-b border-[#FAF8F3] mb-1">
                    Artisanal Skincare
                  </div>
                  {skincareSubcats.map((sub) => (
                    <button
                      key={sub}
                      onClick={() => handleNavClick('skincare', sub)}
                      className="block w-full text-left px-4 py-2 text-xs text-[#24211F] hover:bg-[#FAF8F3] hover:text-[#C5A46D] transition"
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Clothing dropdown */}
            <div
              className="relative group py-2"
              onMouseEnter={() => setActiveDropdown('clothing')}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <button
                onClick={() => handleNavClick('clothing')}
                className="flex items-center gap-1 text-xs uppercase tracking-widest font-medium text-[#24211F] group-hover:text-[#C5A46D] transition"
              >
                Clothing
                <ChevronDown className="w-3 h-3 text-[#77716A] group-hover:text-[#C5A46D] transition-transform group-hover:rotate-180" />
              </button>
              {activeDropdown === 'clothing' && (
                <div className="absolute top-full left-0 w-56 bg-white border border-[#E8E1D8] shadow-xl py-3 rounded-none animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-1 text-[10px] uppercase font-semibold text-[#C5A46D] tracking-widest border-b border-[#FAF8F3] mb-1">
                    Women's Couture & Pret
                  </div>
                  {clothingSubcats.map((sub) => (
                    <button
                      key={sub}
                      onClick={() => handleNavClick('clothing', sub)}
                      className="block w-full text-left px-4 py-2 text-xs text-[#24211F] hover:bg-[#FAF8F3] hover:text-[#C5A46D] transition"
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => handleSpecialNav('new')}
              className="text-xs uppercase tracking-widest font-medium text-[#24211F] hover:text-[#C5A46D] transition py-2"
            >
              New Arrivals
            </button>

            <button
              onClick={() => handleSpecialNav('sale')}
              className="text-xs uppercase tracking-widest font-semibold text-[#B94A48] hover:text-[#C5A46D] transition py-2"
            >
              Sale
            </button>
          </nav>

          {/* Centered Brand Wordmark Logo */}
          <div className="text-center cursor-pointer select-none" onClick={() => handleNavClick('all')}>
            <h1 className="font-serif text-2xl sm:text-3xl md:text-4xl tracking-[0.25em] font-semibold text-[#24211F]">
              NAFASAT
            </h1>
            <div className="flex items-center justify-center gap-2 -mt-1">
              <span className="h-[1px] w-3 bg-[#C5A46D]" />
              <span className="text-[9px] uppercase tracking-[0.35em] text-[#C5A46D] font-medium">
                LUXURY PAKISTAN
              </span>
              <span className="h-[1px] w-3 bg-[#C5A46D]" />
            </div>
          </div>

          {/* Right Action Icons */}
          <div className="flex items-center space-x-2 sm:space-x-4">
            {/* Search */}
            <button
              onClick={onOpenSearch}
              className="p-2 text-[#24211F] hover:text-[#C5A46D] transition"
              title="Search products"
              aria-label="Search"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Wishlist */}
            <button
              onClick={onOpenAccount}
              className="relative p-2 text-[#24211F] hover:text-[#C5A46D] transition hidden sm:block"
              title="View Wishlist"
              aria-label="Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlistCount > 0 && (
                <span className="absolute top-1 right-1 bg-[#C5A46D] text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                  {wishlistCount}
                </span>
              )}
            </button>

            {/* Account / Login */}
            <button
              onClick={onOpenAccount}
              className="p-2 text-[#24211F] hover:text-[#C5A46D] transition relative"
              title={currentUser ? `Logged in as ${currentUser.displayName || currentUser.email}` : 'Account Login'}
              aria-label="Account"
            >
              <User className="w-5 h-5" />
              {currentUser && (
                <span className="absolute bottom-1 right-1 w-2 h-2 bg-emerald-500 rounded-full" />
              )}
            </button>

            {/* Admin Portal Toggle */}
            <button
              onClick={onOpenAdmin}
              className={`p-2 transition rounded flex items-center gap-1 ${
                isAdmin
                  ? 'text-[#C5A46D] hover:bg-[#F3EEE7]'
                  : 'text-[#77716A] hover:text-[#24211F]'
              }`}
              title="Admin Dashboard"
              aria-label="Admin Portal"
            >
              <ShieldCheck className="w-5 h-5" />
              <span className="hidden xl:inline text-[11px] font-semibold uppercase tracking-wider">
                {isAdmin ? 'Admin' : 'Portal'}
              </span>
            </button>

            {/* Shopping Bag / Cart */}
            <button
              onClick={() => setIsCartDrawerOpen(true)}
              className="relative p-2 text-[#24211F] hover:text-[#C5A46D] transition"
              title="Shopping Cart"
              aria-label="Cart"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-1 right-1 bg-[#24211F] text-[#FAF8F3] text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold border border-[#C5A46D]">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 top-28 bg-[#FAF8F3] z-50 overflow-y-auto px-6 py-6 border-t border-[#E8E1D8] animate-in fade-in duration-200">
          <div className="flex flex-col space-y-4">
            <button
              onClick={() => handleNavClick('all')}
              className="text-left py-2 text-sm uppercase tracking-widest font-medium border-b border-[#E8E1D8]"
            >
              Home
            </button>

            {/* Mobile Jewellery */}
            <div className="py-2 border-b border-[#E8E1D8]">
              <div
                onClick={() => handleNavClick('jewellery')}
                className="font-serif text-lg font-medium text-[#24211F] mb-2 flex items-center justify-between"
              >
                <span>Fine Jewellery</span>
                <span className="text-xs text-[#C5A46D]">View All →</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pl-2">
                {jewellerySubcats.map((sub) => (
                  <button
                    key={sub}
                    onClick={() => handleNavClick('jewellery', sub)}
                    className="text-left text-xs text-[#77716A] hover:text-[#C5A46D] py-1"
                  >
                    • {sub}
                  </button>
                ))}
              </div>
            </div>

            {/* Mobile Skincare */}
            <div className="py-2 border-b border-[#E8E1D8]">
              <div
                onClick={() => handleNavClick('skincare')}
                className="font-serif text-lg font-medium text-[#24211F] mb-2 flex items-center justify-between"
              >
                <span>Skincare & Beauty</span>
                <span className="text-xs text-[#C5A46D]">View All →</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pl-2">
                {skincareSubcats.map((sub) => (
                  <button
                    key={sub}
                    onClick={() => handleNavClick('skincare', sub)}
                    className="text-left text-xs text-[#77716A] hover:text-[#C5A46D] py-1"
                  >
                    • {sub}
                  </button>
                ))}
              </div>
            </div>

            {/* Mobile Clothing */}
            <div className="py-2 border-b border-[#E8E1D8]">
              <div
                onClick={() => handleNavClick('clothing')}
                className="font-serif text-lg font-medium text-[#24211F] mb-2 flex items-center justify-between"
              >
                <span>Women's Clothing</span>
                <span className="text-xs text-[#C5A46D]">View All →</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pl-2">
                {clothingSubcats.map((sub) => (
                  <button
                    key={sub}
                    onClick={() => handleNavClick('clothing', sub)}
                    className="text-left text-xs text-[#77716A] hover:text-[#C5A46D] py-1"
                  >
                    • {sub}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => handleSpecialNav('new')}
              className="text-left py-2 text-sm uppercase tracking-widest font-medium border-b border-[#E8E1D8]"
            >
              New Arrivals
            </button>

            <button
              onClick={() => handleSpecialNav('sale')}
              className="text-left py-2 text-sm uppercase tracking-widest font-semibold text-[#B94A48] border-b border-[#E8E1D8]"
            >
              Sale & Promotions
            </button>

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="text-left py-2 text-sm uppercase tracking-widest font-semibold text-[#C5A46D]"
            >
              Admin Dashboard
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
