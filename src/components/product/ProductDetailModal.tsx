import React, { useState, useEffect } from 'react';
import {
  X,
  Heart,
  ShoppingBag,
  Star,
  ShieldCheck,
  Truck,
  RotateCcw,
  Sparkles,
  Ruler,
  Check,
  ChevronRight,
  ChevronLeft,
  ZoomIn,
  MessageSquare,
  Send,
} from 'lucide-react';
import { Product, Review } from '../../types';
import { formatPKR, formatDate } from '../../utils/format';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useAuth } from '../../context/AuthContext';
import { getProductReviews, addReview } from '../../services/storeService';

interface ProductDetailModalProps {
  product: Product | null;
  allProducts: Product[];
  onClose: () => void;
  onSelectProduct: (p: Product) => void;
  onDirectCheckout: () => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  allProducts,
  onClose,
  onSelectProduct,
  onDirectCheckout,
}) => {
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { currentUser } = useAuth();

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [showSizeGuide, setShowSizeGuide] = useState(false);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [activeTab, setActiveTab] = useState<'details' | 'specs' | 'reviews'>('details');

  // Review Form state
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState('');
  const [reviewError, setReviewError] = useState('');

  useEffect(() => {
    if (product) {
      setActiveImageIdx(0);
      setQuantity(1);
      setSelectedSize(product.sizes && product.sizes.length > 0 ? product.sizes[0] : '');
      setSelectedColor(product.colors && product.colors.length > 0 ? product.colors[0] : '');
      setReviewMessage('');
      setReviewError('');
      getProductReviews(product.id)
        .then(setReviews)
        .catch(() => setReviews([]));
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSizeGuide) {
          setShowSizeGuide(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [product, showSizeGuide, onClose]);

  if (!product) return null;

  const isWishlisted = isInWishlist(product.id);
  const discountPercent =
    product.discountPrice && product.discountPrice < product.price
      ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
      : 0;

  const handleAddToCart = () => {
    addToCart(product, quantity, selectedSize || undefined, selectedColor || undefined);
  };

  const handleBuyNow = () => {
    addToCart(product, quantity, selectedSize || undefined, selectedColor || undefined);
    onClose();
    onDirectCheckout();
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewMessage('');
    setReviewError('');

    if (!currentUser) {
      setReviewError('Please sign in to your patron account before submitting a review.');
      return;
    }

    if (!newComment.trim()) return;

    setIsSubmittingReview(true);
    try {
      await addReview({
        productId: product.id,
        productName: product.title,
        userId: currentUser.uid,
        userName: reviewerName.trim() || currentUser.displayName || 'Nafasat Patron',
        rating: newRating,
        comment: newComment.trim(),
      });

      setNewComment('');
      setReviewMessage(
        'Thank you! Your review has been submitted and will appear once approved by our moderator.'
      );
    } catch (err: unknown) {
      setReviewError(
        err instanceof Error ? err.message : 'Unable to submit review. Please try again.'
      );
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const relatedProducts = allProducts
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 3);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={product.title}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-5xl bg-[#FAF8F3] border border-[#E8E1D8] shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2 text-[#77716A] hover:text-[#24211F] bg-white/80 rounded-full transition shadow"
          aria-label="Close Modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 sm:p-8">
          {/* Left Column: Image Gallery (Up to 4 images) */}
          <div className="space-y-4">
            {/* Primary Main Image with Magnified Viewport & Controls */}
            <div className="relative aspect-[3/4] bg-white border border-[#E8E1D8] overflow-hidden group">
              <img
                src={
                  product.images[activeImageIdx] ||
                  'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=80'
                }
                alt={product.title}
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-125 cursor-zoom-in"
              />

              {discountPercent > 0 && (
                <div className="absolute top-3 left-3 bg-[#B94A48] text-white text-[11px] font-semibold tracking-wider uppercase px-2.5 py-1 z-10">
                  Save {discountPercent}%
                </div>
              )}

              {/* Image Counter Badge */}
              <div className="absolute top-3 right-3 bg-black/50 backdrop-blur-sm text-white text-[10px] font-medium px-2 py-0.5 rounded z-10">
                {activeImageIdx + 1} / {product.images.length}
              </div>

              {/* Prev / Next navigation buttons on desktop and mobile */}
              {product.images.length > 1 && (
                <>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImageIdx((prev) => (prev - 1 + product.images.length) % product.images.length);
                    }}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/80 hover:bg-[#C5A46D] text-[#24211F] hover:text-white shadow transition z-10"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImageIdx((prev) => (prev + 1) % product.images.length);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/80 hover:bg-[#C5A46D] text-[#24211F] hover:text-white shadow transition z-10"
                    aria-label="Next image"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}

              {/* Zoom hint */}
              <div className="absolute bottom-2.5 right-2.5 text-[10px] text-white/80 bg-black/40 px-2 py-0.5 rounded flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                <ZoomIn className="w-3 h-3" />
                <span>Hover to zoom</span>
              </div>
            </div>

            {/* Thumbnail Strip (Displays up to 4 uploaded images) */}
            {product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-2.5">
                {product.images.slice(0, 4).map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIdx(idx)}
                    className={`relative aspect-[3/4] border-2 transition overflow-hidden ${
                      activeImageIdx === idx
                        ? 'border-[#C5A46D] ring-2 ring-[#C5A46D]/30'
                        : 'border-[#E8E1D8] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={`Gallery angle ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Product Info & Actions */}
          <div className="flex flex-col justify-between space-y-6">
            <div>
              {/* Category Breadcrumb & SKU */}
              <div className="flex items-center justify-between text-xs text-[#77716A] uppercase tracking-widest pb-1 border-b border-[#E8E1D8]/60">
                <span>
                  {product.category} / {product.subcategory}
                </span>
                <span className="font-mono text-[11px] text-[#A49F98]">SKU: {product.sku}</span>
              </div>

              {/* Product Title */}
              <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#24211F] mt-3 leading-snug">
                {product.title}
              </h2>

              {/* Rating and Stock Status */}
              <div className="flex items-center gap-4 mt-2">
                <div className="flex items-center text-[#C5A46D] text-xs font-semibold gap-1">
                  <Star className="w-4 h-4 fill-[#C5A46D]" />
                  <span>{product.rating || 5.0}</span>
                  <span className="text-[#77716A] font-normal">({reviews.length || product.reviewCount || 1} reviews)</span>
                </div>

                <div className="h-3 w-[1px] bg-[#E8E1D8]" />

                <div className="text-xs">
                  {product.stock > 0 ? (
                    <span className="text-emerald-700 font-medium flex items-center gap-1">
                      <span className="w-2 h-2 bg-emerald-600 rounded-full animate-ping" />
                      In Stock ({product.stock} available)
                    </span>
                  ) : (
                    <span className="text-rose-600 font-medium">Temporarily Sold Out</span>
                  )}
                </div>
              </div>

              {/* Price Block */}
              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-serif text-2xl sm:text-3xl font-semibold text-[#24211F]">
                  {formatPKR(product.discountPrice ?? product.price)}
                </span>
                {product.discountPrice && (
                  <span className="text-base text-[#77716A] line-through">
                    {formatPKR(product.price)}
                  </span>
                )}
                {discountPercent > 0 && (
                  <span className="text-xs font-semibold text-[#B94A48] tracking-wider uppercase">
                    Save {formatPKR(product.price - product.discountPrice!)}
                  </span>
                )}
              </div>

              {/* Short Description */}
              <p className="text-xs sm:text-sm text-[#77716A] leading-relaxed mt-4">
                {product.description}
              </p>

              {/* Color Selection if available */}
              {product.colors && product.colors.length > 0 && (
                <div className="mt-5">
                  <label className="block text-xs uppercase tracking-wider font-semibold text-[#24211F] mb-2">
                    Color: <span className="font-normal text-[#77716A]">{selectedColor}</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {product.colors.map((c) => (
                      <button
                        key={c}
                        onClick={() => setSelectedColor(c)}
                        className={`px-3 py-1.5 text-xs border transition ${
                          selectedColor === c
                            ? 'border-[#24211F] bg-[#24211F] text-[#FAF8F3] font-medium'
                            : 'border-[#E8E1D8] bg-white text-[#24211F] hover:border-[#C5A46D]'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Size Selection & Size Guide */}
              {product.sizes && product.sizes.length > 0 && (
                <div className="mt-5">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs uppercase tracking-wider font-semibold text-[#24211F]">
                      Size: <span className="font-normal text-[#77716A]">{selectedSize}</span>
                    </label>
                    {product.category === 'clothing' && (
                      <button
                        onClick={() => setShowSizeGuide(true)}
                        className="text-xs text-[#C5A46D] hover:underline flex items-center gap-1 font-medium"
                      >
                        <Ruler className="w-3.5 h-3.5" />
                        <span>Size Guide</span>
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((s) => (
                      <button
                        key={s}
                        onClick={() => setSelectedSize(s)}
                        className={`px-3.5 py-1.5 text-xs border min-w-10 text-center transition ${
                          selectedSize === s
                            ? 'border-[#24211F] bg-[#24211F] text-[#FAF8F3] font-medium'
                            : 'border-[#E8E1D8] bg-white text-[#24211F] hover:border-[#C5A46D]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quantity Stepper */}
              <div className="mt-5 flex items-center gap-4">
                <label className="text-xs uppercase tracking-wider font-semibold text-[#24211F]">
                  Quantity:
                </label>
                <div className="flex items-center border border-[#E8E1D8] bg-white">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="px-3 py-1 hover:text-[#C5A46D] transition"
                  >
                    -
                  </button>
                  <span className="px-3 py-1 text-xs font-semibold text-[#24211F]">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                    className="px-3 py-1 hover:text-[#C5A46D] transition"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Primary Purchase Buttons */}
              <div className="mt-6 space-y-2.5">
                <div className="flex gap-3">
                  <button
                    onClick={handleAddToCart}
                    disabled={product.stock <= 0}
                    className="flex-1 py-3.5 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C5A46D] transition flex items-center justify-center gap-2 shadow-md disabled:opacity-50"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add to Bag</span>
                  </button>

                  <button
                    onClick={() => toggleWishlist(product.id)}
                    className={`p-3.5 border transition ${
                      isWishlisted
                        ? 'border-rose-300 bg-rose-50 text-rose-600'
                        : 'border-[#E8E1D8] bg-white text-[#77716A] hover:text-rose-600'
                    }`}
                    title="Add to Wishlist"
                  >
                    <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-rose-600' : ''}`} />
                  </button>
                </div>

                <button
                  onClick={handleBuyNow}
                  disabled={product.stock <= 0}
                  className="w-full py-3 bg-[#C5A46D] text-white text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#9E7D47] transition shadow disabled:opacity-50"
                >
                  Buy Now
                </button>
              </div>

              {/* Guarantees Box */}
              <div className="mt-6 p-3.5 bg-white border border-[#E8E1D8] space-y-2 text-xs text-[#77716A]">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#C5A46D]" />
                  <span>Nationwide Insured Courier Dispatch across Pakistan.</span>
                </div>
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-[#C5A46D]" />
                  <span>7-Day Return / Exchange Guarantee.</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#C5A46D]" />
                  <span>100% Authentic Luxury Guarantee.</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabbed Specification & Reviews Section */}
        <div className="border-t border-[#E8E1D8] p-6 sm:p-8 bg-white">
          <div className="flex border-b border-[#E8E1D8] space-x-8 mb-6">
            <button
              onClick={() => setActiveTab('details')}
              className={`pb-3 text-xs uppercase tracking-widest font-semibold transition border-b-2 ${
                activeTab === 'details'
                  ? 'border-[#C5A46D] text-[#24211F]'
                  : 'border-transparent text-[#77716A] hover:text-[#24211F]'
              }`}
            >
              Description & Craftsmanship
            </button>
            <button
              onClick={() => setActiveTab('specs')}
              className={`pb-3 text-xs uppercase tracking-widest font-semibold transition border-b-2 ${
                activeTab === 'specs'
                  ? 'border-[#C5A46D] text-[#24211F]'
                  : 'border-transparent text-[#77716A] hover:text-[#24211F]'
              }`}
            >
              Category Specifications
            </button>
            <button
              onClick={() => setActiveTab('reviews')}
              className={`pb-3 text-xs uppercase tracking-widest font-semibold transition border-b-2 ${
                activeTab === 'reviews'
                  ? 'border-[#C5A46D] text-[#24211F]'
                  : 'border-transparent text-[#77716A] hover:text-[#24211F]'
              }`}
            >
              Client Reviews ({reviews.length})
            </button>
          </div>

          {/* Tab 1: Details */}
          {activeTab === 'details' && (
            <div className="text-xs sm:text-sm text-[#77716A] leading-relaxed space-y-3 max-w-3xl">
              <p>{product.description}</p>
              <p>
                Each Nafasat heirloom is individually inspected in our Lahore quality laboratory to verify pristine finishing, security of gemstone settings, and immaculate stitching.
              </p>
            </div>
          )}

          {/* Tab 2: Category Specs */}
          {activeTab === 'specs' && (
            <div className="max-w-3xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {product.category === 'jewellery' && product.specs && (
                  <>
                    {product.specs.material && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8]">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Base & Plating
                        </span>
                        <span className="text-[#77716A]">{product.specs.material}</span>
                      </div>
                    )}
                    {product.specs.gemstone && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8]">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Gemstones & Pearls
                        </span>
                        <span className="text-[#77716A]">{product.specs.gemstone}</span>
                      </div>
                    )}
                    {product.specs.karat && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8]">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Gold Karat Quality
                        </span>
                        <span className="text-[#77716A]">{product.specs.karat}</span>
                      </div>
                    )}
                    {product.specs.jewelryType && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8]">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Jewellery Classification
                        </span>
                        <span className="text-[#77716A]">{product.specs.jewelryType}</span>
                      </div>
                    )}
                  </>
                )}

                {product.category === 'skincare' && product.specs && (
                  <>
                    {product.specs.skinType && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8] sm:col-span-2">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Suitable Skin Types
                        </span>
                        <span className="text-[#77716A]">{product.specs.skinType}</span>
                      </div>
                    )}
                    {product.specs.ingredients && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8] sm:col-span-2">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Key Botanical Ingredients
                        </span>
                        <span className="text-[#77716A] leading-relaxed">{product.specs.ingredients}</span>
                      </div>
                    )}
                    {product.specs.usage && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8] sm:col-span-2">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Application Ritual
                        </span>
                        <span className="text-[#77716A] leading-relaxed">{product.specs.usage}</span>
                      </div>
                    )}
                    {product.specs.volume && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8]">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Volume / Net Weight
                        </span>
                        <span className="text-[#77716A]">{product.specs.volume}</span>
                      </div>
                    )}
                    {product.specs.expiry && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8]">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Shelf Life & Expiry
                        </span>
                        <span className="text-[#77716A]">{product.specs.expiry}</span>
                      </div>
                    )}
                  </>
                )}

                {product.category === 'clothing' && product.specs && (
                  <>
                    {product.specs.fabric && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8] sm:col-span-2">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Fabric Details
                        </span>
                        <span className="text-[#77716A]">{product.specs.fabric}</span>
                      </div>
                    )}
                    {product.specs.careInstructions && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8] sm:col-span-2">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-0.5">
                          Care & Dry Clean Instructions
                        </span>
                        <span className="text-[#77716A]">{product.specs.careInstructions}</span>
                      </div>
                    )}
                    {product.specs.measurements && (
                      <div className="p-3 bg-[#FAF8F3] border border-[#E8E1D8] sm:col-span-2">
                        <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-1">
                          Key Measurements
                        </span>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          {Object.entries(product.specs.measurements).map(([k, v]) => (
                            <div key={k} className="flex justify-between border-b border-[#E8E1D8] py-1">
                              <span className="text-[#24211F]">{k}:</span>
                              <span className="font-medium text-[#77716A]">{v}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Reviews */}
          {activeTab === 'reviews' && (
            <div className="max-w-3xl space-y-6">
              {/* Existing Reviews List */}
              <div className="space-y-4">
                {reviews.length === 0 ? (
                  <p className="text-xs text-[#77716A] italic">
                    Be the first patron to review this exquisite creation.
                  </p>
                ) : (
                  reviews.map((rev) => (
                    <div key={rev.id} className="p-4 bg-[#FAF8F3] border border-[#E8E1D8]">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-xs text-[#24211F]">{rev.userName}</span>
                        <span className="text-[10px] text-[#A49F98]">{formatDate(rev.createdAt)}</span>
                      </div>
                      <div className="flex text-[#C5A46D] mb-2">
                        {[...Array(5)].map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < rev.rating ? 'fill-[#C5A46D]' : 'text-stone-300'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-[#77716A] leading-relaxed">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Submit a Review Form */}
              <form onSubmit={handleReviewSubmit} className="mt-6 pt-6 border-t border-[#E8E1D8] space-y-3">
                <h4 className="font-serif text-base font-semibold text-[#24211F]">
                  Write a Customer Review
                </h4>

                {!currentUser ? (
                  <p className="p-3 bg-[#F3EEE7] border border-[#E8E1D8] text-xs text-[#77716A]">
                    Please sign in to your Nafasat patron account to submit a verified review. Reviews are published after moderator approval.
                  </p>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#24211F]">Rating:</span>
                      <div className="flex gap-1 text-[#C5A46D]">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            type="button"
                            key={star}
                            onClick={() => setNewRating(star)}
                            aria-label={`Rate ${star} out of 5`}
                            className="p-1 hover:scale-110 transition"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                star <= newRating ? 'fill-[#C5A46D]' : 'text-stone-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="Your Name (e.g. Zainab - Karachi)"
                        value={reviewerName}
                        onChange={(e) => setReviewerName(e.target.value)}
                        className="p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>

                    <textarea
                      rows={3}
                      placeholder="Share your experience with the fabric, finish, packaging, or texture..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                    />

                    {reviewError && <p className="text-xs text-rose-700 font-medium">{reviewError}</p>}
                    {reviewMessage && <p className="text-xs text-emerald-700 font-medium">{reviewMessage}</p>}

                    <button
                      type="submit"
                      disabled={isSubmittingReview || !newComment.trim()}
                      className="px-5 py-2.5 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-wider font-medium hover:bg-[#C5A46D] transition disabled:opacity-50 flex items-center gap-2"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isSubmittingReview ? 'Submitting...' : 'Submit Review'}</span>
                    </button>
                  </>
                )}
              </form>
            </div>
          )}

          {/* Related Products Section */}
          {relatedProducts.length > 0 && (
            <div className="mt-10 pt-8 border-t border-[#E8E1D8]">
              <h4 className="font-serif text-lg font-semibold text-[#24211F] mb-4">
                You May Also Admire
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {relatedProducts.map((rel) => (
                  <div
                    key={rel.id}
                    onClick={() => onSelectProduct(rel)}
                    className="flex gap-3 p-2 bg-[#FAF8F3] border border-[#E8E1D8] cursor-pointer hover:border-[#C5A46D] transition group"
                  >
                    <img
                      src={rel.images[0]}
                      alt={rel.title}
                      className="w-16 h-20 object-cover border border-white"
                    />
                    <div className="flex flex-col justify-between py-1">
                      <h5 className="font-serif text-xs font-medium text-[#24211F] line-clamp-1 group-hover:text-[#C5A46D]">
                        {rel.title}
                      </h5>
                      <span className="text-xs font-semibold text-[#24211F]">
                        {formatPKR(rel.discountPrice ?? rel.price)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Size Guide Modal for Clothing */}
      {showSizeGuide && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-[#FAF8F3] max-w-lg w-full p-6 border border-[#E8E1D8] shadow-2xl relative">
            <button
              onClick={() => setShowSizeGuide(false)}
              className="absolute top-4 right-4 p-1 text-[#77716A] hover:text-[#24211F]"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-serif text-xl font-semibold text-[#24211F] mb-2">
              Pakistani Standard Couture Size Guide (Inches)
            </h3>
            <p className="text-xs text-[#77716A] mb-4">
              All pret and bespoke measurements are tailored for comfortable elegant silhouettes.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F3EEE7] border-b border-[#E8E1D8]">
                    <th className="p-2 font-semibold">Size</th>
                    <th className="p-2 font-semibold">Chest</th>
                    <th className="p-2 font-semibold">Waist</th>
                    <th className="p-2 font-semibold">Hips</th>
                    <th className="p-2 font-semibold">Length</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E1D8] text-[#77716A]">
                  <tr>
                    <td className="p-2 font-semibold text-[#24211F]">XS</td>
                    <td className="p-2">36"</td>
                    <td className="p-2">32"</td>
                    <td className="p-2">38"</td>
                    <td className="p-2">42"</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-semibold text-[#24211F]">S</td>
                    <td className="p-2">38"</td>
                    <td className="p-2">34"</td>
                    <td className="p-2">40"</td>
                    <td className="p-2">43"</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-semibold text-[#24211F]">M</td>
                    <td className="p-2">41"</td>
                    <td className="p-2">37"</td>
                    <td className="p-2">43"</td>
                    <td className="p-2">44"</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-semibold text-[#24211F]">L</td>
                    <td className="p-2">44"</td>
                    <td className="p-2">40"</td>
                    <td className="p-2">46"</td>
                    <td className="p-2">45"</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-semibold text-[#24211F]">XL</td>
                    <td className="p-2">47"</td>
                    <td className="p-2">43"</td>
                    <td className="p-2">49"</td>
                    <td className="p-2">45"</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="mt-4 text-right">
              <button
                onClick={() => setShowSizeGuide(false)}
                className="px-4 py-2 bg-[#24211F] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#C5A46D] transition"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
