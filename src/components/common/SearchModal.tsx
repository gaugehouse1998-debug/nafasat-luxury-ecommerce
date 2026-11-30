import React, { useState, useMemo } from 'react';
import { Search, X, ArrowRight, Tag } from 'lucide-react';
import { Product } from '../../types';
import { formatPKR } from '../../utils/format';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onSelectProduct: (p: Product) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  products,
  onSelectProduct,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredProducts = useMemo(() => {
    if (!searchTerm.trim()) return [];
    const term = searchTerm.toLowerCase().trim();
    return products
      .filter(
        (p) =>
          p.title.toLowerCase().includes(term) ||
          p.category.toLowerCase().includes(term) ||
          (p.subcategory && p.subcategory.toLowerCase().includes(term)) ||
          p.sku.toLowerCase().includes(term) ||
          p.description.toLowerCase().includes(term)
      )
      .slice(0, 8);
  }, [searchTerm, products]);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search Products"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-4 sm:p-6 flex items-start justify-center pt-20 animate-in fade-in duration-150"
    >
      <div className="bg-[#FAF8F3] border border-[#E8E1D8] shadow-2xl w-full max-w-2xl overflow-hidden relative">
        {/* Header & Search Input */}
        <div className="p-4 sm:p-6 border-b border-[#E8E1D8] bg-white flex items-center gap-3">
          <Search className="w-5 h-5 text-[#C5A46D] shrink-0" />
          <input
            type="text"
            autoFocus
            aria-label="Search catalog"
            placeholder="Search by product name, category, SKU (e.g. Polki, Saffron, Silk, NF-JWL)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-sm sm:text-base text-[#24211F] bg-transparent focus:outline-none placeholder:text-[#A49F98]"
          />
          <button
            onClick={onClose}
            aria-label="Close Search"
            className="p-1.5 text-[#77716A] hover:text-[#24211F] transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Suggestion Tags */}
        <div className="px-6 py-3 bg-[#F3EEE7] border-b border-[#E8E1D8] flex flex-wrap items-center gap-2 text-xs text-[#77716A]">
          <span className="font-semibold text-[#24211F]">Popular Searches:</span>
          {['Polki Choker', 'Saffron Serum', 'Raw Silk', 'Solitaire Ring', 'Sunscreen'].map((s) => (
            <button
              key={s}
              onClick={() => setSearchTerm(s)}
              className="px-2.5 py-1 bg-white border border-[#E8E1D8] hover:border-[#C5A46D] text-[#24211F] text-[11px] transition"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Results Container */}
        <div className="p-4 sm:p-6 max-h-[60vh] overflow-y-auto">
          {searchTerm.trim() && filteredProducts.length === 0 ? (
            <div className="text-center py-12 text-xs text-[#77716A]">
              No luxury pieces matching <span className="font-semibold text-[#24211F]">"{searchTerm}"</span> found.
            </div>
          ) : filteredProducts.length > 0 ? (
            <div className="divide-y divide-[#E8E1D8]">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  onClick={() => {
                    onSelectProduct(p);
                    onClose();
                  }}
                  className="py-3 flex items-center justify-between cursor-pointer group hover:bg-white px-2 transition"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={p.images[0]}
                      alt={p.title}
                      className="w-12 h-14 object-cover border border-[#E8E1D8]"
                    />
                    <div>
                      <h4 className="font-serif text-sm font-medium text-[#24211F] group-hover:text-[#C5A46D] transition">
                        {p.title}
                      </h4>
                      <div className="text-[11px] text-[#77716A] flex items-center gap-2 mt-0.5">
                        <span className="uppercase">{p.category}</span>
                        <span>•</span>
                        <span className="font-mono text-[#A49F98]">SKU: {p.sku}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#24211F]">
                      {formatPKR(p.discountPrice ?? p.price)}
                    </span>
                    <ArrowRight className="w-4 h-4 text-[#77716A] group-hover:text-[#C5A46D] group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-[#A49F98]">
              Type above to discover our collection of fine jewellery, skincare, and couture.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
