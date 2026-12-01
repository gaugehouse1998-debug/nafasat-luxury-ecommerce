import React from 'react';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { Product } from '../../types';
import { formatPKR } from '../../utils/format';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';

interface ProductCardProps {
  product: Product;
  onOpenDetail: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onOpenDetail }) => {
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const isWishlisted = isInWishlist(product.id);

  const discountPercent =
    product.discountPrice && product.discountPrice < product.price
      ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
      : 0;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(
      product,
      1,
      product.sizes && product.sizes.length > 0 ? product.sizes[0] : undefined,
      product.colors && product.colors.length > 0 ? product.colors[0] : undefined
    );
  };

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  const [primaryImgError, setPrimaryImgError] = React.useState(false);
  const primaryImage = product.images[0] || 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80';
  const secondaryImage = product.images[1] || primaryImage;

  return (
    <div
      onClick={() => onOpenDetail(product)}
      className="group bg-white border border-[#E8E1D8] cursor-pointer flex flex-col justify-between transition-all duration-300 hover:shadow-xl hover:border-[#C5A46D]/60 relative"
    >
      {/* Badges / Labels */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5 items-start">
        {discountPercent > 0 && (
          <span className="bg-[#B94A48] text-white text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5">
            -{discountPercent}%
          </span>
        )}
        {product.isNewArrival && (
          <span className="bg-[#24211F] text-[#FAF8F3] text-[10px] font-medium tracking-wider uppercase px-2 py-0.5">
            New
          </span>
        )}
        {product.isBestSeller && (
          <span className="bg-[#C5A46D] text-white text-[10px] font-medium tracking-wider uppercase px-2 py-0.5">
            Best Seller
          </span>
        )}
      </div>

      {/* Wishlist Button */}
      <button
        onClick={handleWishlistClick}
        aria-label="Wishlist"
        className={`absolute top-3 right-3 z-10 p-2 rounded-full transition-all duration-200 ${
          isWishlisted
            ? 'bg-rose-50 text-rose-600 shadow'
            : 'bg-white/80 backdrop-blur-sm text-[#77716A] hover:text-rose-600'
        }`}
      >
        <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-600' : ''}`} />
      </button>

      {/* Image Container with Editorial Aspect Ratio */}
      <div className="relative aspect-[3/4] overflow-hidden bg-[#F3EEE7]">
        {primaryImgError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#F3EEE7] to-[#E8E1D8]">
            <span className="font-serif text-lg text-[#24211F]">{product.title}</span>
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#77716A] mt-1">
              Nafasat Atelier
            </span>
          </div>
        ) : (
          <img
            src={primaryImage}
            alt={product.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setPrimaryImgError(true)}
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        )}
        {!primaryImgError && product.images.length > 1 && (
          <img
            src={secondaryImage}
            alt={`${product.title} alternate angle`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
            className="w-full h-full object-cover absolute inset-0 opacity-0 transition-opacity duration-500 ease-in-out group-hover:opacity-100"
          />
        )}

        {/* Quick Add overlay button on desktop */}
        <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 hidden sm:flex justify-center">
          <button
            onClick={handleQuickAdd}
            className="w-full py-2 bg-white text-[#24211F] text-[11px] font-semibold uppercase tracking-widest hover:bg-[#C5A46D] hover:text-white transition flex items-center justify-center gap-2 shadow"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Quick Add</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col justify-between bg-white">
        <div>
          <div className="flex items-center justify-between text-[11px] text-[#77716A] uppercase tracking-wider mb-1">
            <span>{product.subcategory || product.category}</span>
            {product.rating && (
              <span className="flex items-center gap-0.5 text-[#C5A46D] font-medium">
                <Star className="w-3 h-3 fill-[#C5A46D]" />
                {product.rating}
              </span>
            )}
          </div>

          <h3 className="font-serif text-sm sm:text-base font-medium text-[#24211F] line-clamp-2 group-hover:text-[#C5A46D] transition-colors leading-snug">
            {product.title}
          </h3>
        </div>

        <div className="mt-3 pt-2 border-t border-[#FAF8F3] flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-sm sm:text-base font-semibold text-[#24211F]">
              {formatPKR(product.discountPrice ?? product.price)}
            </span>
            {product.discountPrice && (
              <span className="text-xs text-[#77716A] line-through">
                {formatPKR(product.price)}
              </span>
            )}
          </div>

          {/* Mobile quick add button */}
          <button
            onClick={handleQuickAdd}
            className="sm:hidden p-2 text-[#24211F] hover:text-[#C5A46D] border border-[#E8E1D8]"
            title="Add to bag"
          >
            <ShoppingBag className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
