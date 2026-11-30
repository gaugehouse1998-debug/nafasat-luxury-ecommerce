import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Product } from '../../types';
import { formatPKR } from '../../utils/format';

interface ExclusiveCollectionProps {
  products: Product[];
  onOpenDetail: (p: Product) => void;
  onExploreSale: () => void;
}

export const ExclusiveCollection: React.FC<ExclusiveCollectionProps> = ({
  products,
  onOpenDetail,
  onExploreSale,
}) => {
  const exclusiveProduct = products.find((p) => p.isFeatured) || products[0];
  const saleProducts = products.filter((p) => p.discountPrice && p.discountPrice < p.price).slice(0, 3);

  if (!exclusiveProduct) return null;

  return (
    <section className="py-20 bg-[#F3EEE7] border-y border-[#E8E1D8]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Highlight Spotlight */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-white border border-[#E8E1D8] p-6 sm:p-12 shadow-xl">
          <div className="lg:col-span-6 relative aspect-[4/5] sm:aspect-square overflow-hidden bg-[#FAF8F3]">
            <img
              src={exclusiveProduct.images[0]}
              alt={exclusiveProduct.title}
              className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
            />
            <div className="absolute top-4 left-4 bg-[#24211F] text-[#FAF8F3] text-[10px] uppercase tracking-[0.25em] font-semibold px-3 py-1">
              Atelier Highlight
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5 lg:pl-6">
            <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.3em] font-semibold text-[#C5A46D]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>The Masterpiece Archive</span>
            </div>

            <h3 className="font-serif text-3xl sm:text-4xl text-[#24211F] leading-tight">
              {exclusiveProduct.title}
            </h3>

            <p className="text-xs sm:text-sm text-[#77716A] leading-relaxed">
              {exclusiveProduct.description}
            </p>

            <div className="flex items-baseline gap-3 pt-2">
              <span className="font-serif text-2xl sm:text-3xl font-semibold text-[#24211F]">
                {formatPKR(exclusiveProduct.discountPrice ?? exclusiveProduct.price)}
              </span>
              {exclusiveProduct.discountPrice && (
                <span className="text-sm text-[#77716A] line-through">
                  {formatPKR(exclusiveProduct.price)}
                </span>
              )}
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-4">
              <button
                onClick={() => onOpenDetail(exclusiveProduct)}
                className="px-8 py-3.5 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C5A46D] transition shadow"
              >
                View Piece Details
              </button>

              <button
                onClick={onExploreSale}
                className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-semibold text-[#24211F] hover:text-[#C5A46D] transition"
              >
                <span>Browse All Special Offers</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Mini Promotional Grid for Sale Products */}
        {saleProducts.length > 0 && (
          <div className="mt-16">
            <div className="flex items-center justify-between mb-8 border-b border-[#E8E1D8] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-[0.3em] font-semibold text-[#B94A48] block mb-1">
                  Limited Availability
                </span>
                <h4 className="font-serif text-2xl text-[#24211F]">
                  Curated Seasonal Reductions
                </h4>
              </div>
              <button
                onClick={onExploreSale}
                className="text-xs uppercase tracking-widest font-semibold text-[#C5A46D] hover:underline"
              >
                View All Sale ({saleProducts.length}) →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {saleProducts.map((p) => {
                const offPercent = Math.round(((p.price - p.discountPrice!) / p.price) * 100);
                return (
                  <div
                    key={p.id}
                    onClick={() => onOpenDetail(p)}
                    className="p-4 bg-white border border-[#E8E1D8] cursor-pointer hover:border-[#C5A46D] hover:shadow-md transition flex items-center gap-4 group"
                  >
                    <img
                      src={p.images[0]}
                      alt={p.title}
                      className="w-20 h-24 object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-semibold uppercase text-[#B94A48] tracking-wider block mb-1">
                        Save {offPercent}%
                      </span>
                      <h5 className="font-serif text-xs sm:text-sm font-medium text-[#24211F] line-clamp-1 group-hover:text-[#C5A46D]">
                        {p.title}
                      </h5>
                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="text-xs font-semibold text-[#24211F]">
                          {formatPKR(p.discountPrice!)}
                        </span>
                        <span className="text-[10px] text-[#77716A] line-through">
                          {formatPKR(p.price)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
