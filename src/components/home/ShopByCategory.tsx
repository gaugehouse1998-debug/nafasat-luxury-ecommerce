import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CategoryItem, ProductCategory } from '../../types';

interface ShopByCategoryProps {
  categories: CategoryItem[];
  onSelectCategory: (cat: ProductCategory) => void;
}

export const ShopByCategory: React.FC<ShopByCategoryProps> = ({ categories, onSelectCategory }) => {
  return (
    <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Section Header */}
      <div className="text-center max-w-2xl mx-auto mb-14">
        <span className="text-[11px] uppercase tracking-[0.3em] font-semibold text-[#C5A46D] block mb-2">
          Curated Worlds
        </span>
        <h2 className="font-serif text-3xl sm:text-4xl text-[#24211F] font-normal tracking-wide">
          Shop by Category
        </h2>
        <div className="w-12 h-[1px] bg-[#C5A46D] mx-auto mt-4" />
      </div>

      {/* Three Premium Category Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {categories.map((cat) => (
          <div
            key={cat.id}
            onClick={() => onSelectCategory(cat.slug)}
            className="group relative h-[480px] overflow-hidden cursor-pointer bg-[#24211F] shadow-lg border border-[#E8E1D8]"
          >
            {/* Background Image */}
            <img
              src={cat.image}
              alt={cat.name}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.opacity = '0';
              }}
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 opacity-85 group-hover:opacity-95"
            />

            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

            {/* Bottom Content */}
            <div className="absolute inset-x-0 bottom-0 p-8 text-[#FAF8F3] flex flex-col justify-end">
              <div className="text-[10px] uppercase tracking-[0.3em] text-[#C5A46D] font-medium mb-1.5">
                Collection {cat.order}
              </div>

              <h3 className="font-serif text-2xl sm:text-3xl font-medium tracking-wide text-white mb-2">
                {cat.name}
              </h3>

              <p className="text-xs text-[#E8E1D8] line-clamp-2 font-light leading-relaxed mb-6 opacity-90">
                {cat.description}
              </p>

              <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] font-semibold text-white group-hover:text-[#C5A46D] transition">
                <span>Shop Collection</span>
                <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
