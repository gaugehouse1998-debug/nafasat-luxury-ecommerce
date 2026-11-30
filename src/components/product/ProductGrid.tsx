import React, { useState, useMemo } from 'react';
import { SlidersHorizontal, ArrowUpDown, X, Sparkles } from 'lucide-react';
import { Product, ProductCategory, FilterState } from '../../types';
import { ProductCard } from './ProductCard';
import { formatPKR } from '../../utils/format';

interface ProductGridProps {
  products: Product[];
  isLoading?: boolean;
  currentCategory: ProductCategory | 'all';
  currentSubcategory?: string;
  specialFilter?: 'new' | 'sale';
  onSelectCategory: (cat: ProductCategory | 'all', subcat?: string) => void;
  onOpenProductDetail: (product: Product) => void;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  isLoading = false,
  currentCategory,
  currentSubcategory,
  specialFilter,
  onSelectCategory,
  onOpenProductDetail,
}) => {
  const [sortBy, setSortBy] = useState<FilterState['sortBy']>('newest');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [priceRange, setPriceRange] = useState<number>(100000);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);

  // Subcategories available depending on current category
  const subcategoryList = useMemo(() => {
    if (currentCategory === 'jewellery') {
      return ['All', 'Rings', 'Necklaces', 'Earrings', 'Bracelets', 'Bangles', 'Jewellery Sets', 'Pendants'];
    }
    if (currentCategory === 'skincare') {
      return ['All', 'Face Wash', 'Serums', 'Moisturizers', 'Sunscreen', 'Face Masks', 'Body Care', 'Beauty Essentials'];
    }
    if (currentCategory === 'clothing') {
      return ['All', 'Two Piece Suits', 'Three Piece Suits', 'Eastern Wear', 'Formal Wear', 'Dresses', 'Casual Wear', 'Western Wear', 'Tops'];
    }
    return [];
  }, [currentCategory]);

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        // Enforce Approved and Published products only on public storefront
        if (p.status !== 'Approved' || !p.isPublished) {
          return false;
        }
        // Category filter
        if (currentCategory !== 'all' && p.category !== currentCategory) {
          return false;
        }
        // Subcategory filter
        if (currentSubcategory && currentSubcategory !== 'All' && p.subcategory !== currentSubcategory) {
          return false;
        }
        // Special filter
        if (specialFilter === 'new' && !p.isNewArrival) {
          return false;
        }
        if (specialFilter === 'sale' && !(p.discountPrice && p.discountPrice < p.price)) {
          return false;
        }
        // In-stock
        if (inStockOnly && p.stock <= 0) {
          return false;
        }
        // Max Price
        const effectivePrice = p.discountPrice ?? p.price;
        if (effectivePrice > priceRange) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const priceA = a.discountPrice ?? a.price;
        const priceB = b.discountPrice ?? b.price;

        if (sortBy === 'price-asc') return priceA - priceB;
        if (sortBy === 'price-desc') return priceB - priceA;
        if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
        if (sortBy === 'best-selling') return (b.isBestSeller ? 1 : 0) - (a.isBestSeller ? 1 : 0);
        // default newest
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [
    products,
    currentCategory,
    currentSubcategory,
    specialFilter,
    inStockOnly,
    priceRange,
    sortBy,
  ]);

  return (
    <section id="catalog-section" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Catalog Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#E8E1D8] pb-6 mb-8 gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.3em] font-semibold text-[#C5A46D] mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {specialFilter === 'new'
                ? 'Curated New Releases'
                : specialFilter === 'sale'
                ? 'Exclusive Seasonal Reductions'
                : currentCategory === 'all'
                ? 'The Complete Archive'
                : currentCategory.toUpperCase()}
            </span>
          </div>

          <h2 className="font-serif text-3xl sm:text-4xl text-[#24211F] font-normal tracking-wide capitalize">
            {currentSubcategory && currentSubcategory !== 'All'
              ? currentSubcategory
              : currentCategory === 'all'
              ? 'Heirloom Creations'
              : currentCategory}
          </h2>
        </div>

        {/* Sorting & Filter Trigger */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-[#77716A]">
            <ArrowUpDown className="w-4 h-4 text-[#C5A46D]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as FilterState['sortBy'])}
              className="p-2 bg-white border border-[#E8E1D8] text-xs text-[#24211F] focus:outline-none focus:border-[#C5A46D]"
            >
              <option value="newest">Sort: Newest Masterpieces</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Top Rated by Patrons</option>
              <option value="best-selling">Best Sellers First</option>
            </select>
          </div>

          <button
            onClick={() => setIsFilterDrawerOpen(!isFilterDrawerOpen)}
            className="p-2 bg-white border border-[#E8E1D8] text-xs font-semibold uppercase tracking-wider text-[#24211F] hover:border-[#C5A46D] flex items-center gap-1.5 transition"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#C5A46D]" />
            <span>Refine</span>
          </button>
        </div>
      </div>

      {/* Subcategory Pills Strip */}
      {subcategoryList.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 text-xs scrollbar-none">
          {subcategoryList.map((sub) => {
            const isSelected =
              (!currentSubcategory && sub === 'All') || currentSubcategory === sub;
            return (
              <button
                key={sub}
                onClick={() => onSelectCategory(currentCategory as ProductCategory, sub === 'All' ? undefined : sub)}
                className={`px-4 py-2 uppercase tracking-wider whitespace-nowrap transition border ${
                  isSelected
                    ? 'bg-[#24211F] text-[#FAF8F3] border-[#24211F] font-medium'
                    : 'bg-white text-[#77716A] border-[#E8E1D8] hover:border-[#C5A46D]'
                }`}
              >
                {sub}
              </button>
            );
          })}
        </div>
      )}

      {/* Filter Options Expandable Bar */}
      {isFilterDrawerOpen && (
        <div className="p-5 bg-white border border-[#E8E1D8] mb-8 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs animate-in fade-in duration-150">
          <div>
            <label className="block font-semibold uppercase tracking-wider text-[#24211F] mb-2">
              Maximum Price: {formatPKR(priceRange)}
            </label>
            <input
              type="range"
              min={2000}
              max={60000}
              step={1000}
              value={priceRange}
              onChange={(e) => setPriceRange(Number(e.target.value))}
              className="w-full accent-[#C5A46D]"
            />
          </div>

          <div className="flex items-center">
            <label className="flex items-center gap-2 cursor-pointer font-medium text-[#24211F]">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="rounded text-[#C5A46D] focus:ring-0"
              />
              <span>In-Stock Pieces Only (Immediate Dispatch)</span>
            </label>
          </div>

          <div className="flex justify-end items-center">
            <button
              onClick={() => {
                setPriceRange(100000);
                setInStockOnly(false);
                setSortBy('newest');
                onSelectCategory('all');
              }}
              className="text-xs uppercase tracking-wider font-semibold text-rose-600 hover:underline"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      )}

      {/* Products Counter */}
      <div className="mb-6 text-xs text-[#77716A] font-medium flex items-center justify-between">
        <span>Displaying {filteredProducts.length} handcrafted creation(s)</span>
        {(specialFilter || currentSubcategory || currentCategory !== 'all') && (
          <button
            onClick={() => onSelectCategory('all')}
            className="text-[#C5A46D] hover:underline"
          >
            Clear category filters ×
          </button>
        )}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading catalogue creations"
          className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6"
        >
          {[0, 1, 2, 3].map((slot) => (
            <div key={slot} className="bg-white border border-[#E8E1D8] animate-pulse">
              <div className="aspect-[3/4] bg-[#F3EEE7]" />
              <div className="p-4 space-y-2">
                <div className="h-3 bg-[#E8E1D8] w-1/3" />
                <div className="h-4 bg-[#E8E1D8] w-3/4" />
                <div className="h-3 bg-[#E8E1D8] w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : products.filter((p) => p.status === 'Approved' && p.isPublished).length === 0 ? (
        <div className="text-center py-24 bg-white border border-[#E8E1D8] p-8">
          <p className="font-serif text-xl text-[#24211F] mb-2">
            No creations published in catalogue yet
          </p>
          <p className="text-xs text-[#77716A] max-w-md mx-auto">
            Our atelier curators are preparing upcoming pieces. Authorized administrators can publish products or initialize demo items from the Admin Portal.
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="text-center py-24 bg-white border border-[#E8E1D8] p-8">
          <p className="font-serif text-xl text-[#24211F] mb-2">
            No creations match the selected criteria
          </p>
          <p className="text-xs text-[#77716A] max-w-md mx-auto mb-6">
            Try adjusting your price ceiling or exploring our other collections.
          </p>
          <button
            onClick={() => {
              setPriceRange(100000);
              setInStockOnly(false);
              onSelectCategory('all');
            }}
            className="px-6 py-3 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-widest font-semibold hover:bg-[#C5A46D] transition"
          >
            Show All Collections
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onOpenDetail={onOpenProductDetail}
            />
          ))}
        </div>
      )}
    </section>
  );
};
