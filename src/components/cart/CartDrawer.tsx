import React, { useState } from 'react';
import { X, Trash2, Plus, Minus, ArrowRight, Tag, Sparkles, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatPKR } from '../../utils/format';

interface CartDrawerProps {
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ onProceedToCheckout }) => {
  const {
    cart,
    removeFromCart,
    updateQuantity,
    subtotal,
    deliveryCharges,
    isFreeDelivery,
    amountNeededForFreeDelivery,
    freeDeliveryThreshold,
    appliedCoupon,
    discountAmount,
    finalTotal,
    applyCoupon,
    removeCoupon,
    isCartDrawerOpen,
    setIsCartDrawerOpen,
  } = useCart();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  React.useEffect(() => {
    if (!isCartDrawerOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCartDrawerOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isCartDrawerOpen, setIsCartDrawerOpen]);

  if (!isCartDrawerOpen) return null;

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    setCouponSuccess('');
    if (!couponInput.trim()) return;

    setIsApplyingCoupon(true);
    const res = await applyCoupon(couponInput);
    setIsApplyingCoupon(false);

    if (res.success) {
      setCouponSuccess(res.message);
      setCouponInput('');
    } else {
      setCouponError(res.message);
    }
  };

  const deliveryProgressPercent =
    freeDeliveryThreshold <= 0
      ? 100
      : Math.min(100, Math.round((subtotal / freeDeliveryThreshold) * 100));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      className="fixed inset-0 z-50 overflow-hidden"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={() => setIsCartDrawerOpen(false)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#FAF8F3] border-l border-[#E8E1D8] shadow-2xl flex flex-col justify-between">
          {/* Header */}
          <div className="p-6 border-b border-[#E8E1D8] flex items-center justify-between bg-white">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#C5A46D]" />
              <h3 className="font-serif text-xl tracking-wider uppercase font-semibold text-[#24211F]">
                Shopping Bag ({cart.length})
              </h3>
            </div>
            <button
              onClick={() => setIsCartDrawerOpen(false)}
              aria-label="Close Shopping Bag"
              className="p-2 text-[#77716A] hover:text-[#24211F] transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Delivery Bar */}
          <div className="px-6 py-3 bg-[#F3EEE7] border-b border-[#E8E1D8]">
            {isFreeDelivery ? (
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-800">
                <Sparkles className="w-4 h-4 text-[#C5A46D]" />
                <span>You unlocked <strong>Free White-Glove Nationwide Delivery</strong>!</span>
              </div>
            ) : (
              <div>
                <div className="flex justify-between text-xs text-[#24211F] mb-1.5 font-medium">
                  <span>Add {formatPKR(amountNeededForFreeDelivery)} more for Free Delivery</span>
                  <span>{deliveryProgressPercent}%</span>
                </div>
                <div className="w-full bg-[#E8E1D8] h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-[#C5A46D] h-full transition-all duration-300"
                    style={{ width: `${deliveryProgressPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Cart Item List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {cart.length === 0 ? (
              <div className="text-center py-16">
                <ShoppingBag className="w-12 h-12 text-[#C5A46D]/40 mx-auto mb-4" />
                <h4 className="font-serif text-lg text-[#24211F] mb-1">Your bag is empty</h4>
                <p className="text-xs text-[#77716A] mb-6">
                  Explore our jewellery, skincare, and fashion collections.
                </p>
                <button
                  onClick={() => setIsCartDrawerOpen(false)}
                  className="px-6 py-2.5 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-widest font-medium hover:bg-[#C5A46D] transition"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`}
                  className="flex gap-4 p-3 bg-white border border-[#E8E1D8] relative group"
                >
                  <img
                    src={item.product.images[0] || 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=400&q=80'}
                    alt={item.product.title}
                    className="w-20 h-24 object-cover shrink-0 border border-[#FAF8F3]"
                  />

                  <div className="flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start">
                        <h4 className="font-serif text-sm font-medium text-[#24211F] line-clamp-1 pr-4">
                          {item.product.title}
                        </h4>
                        <button
                          onClick={() => removeFromCart(item.productId, item.selectedSize, item.selectedColor)}
                          className="text-[#77716A] hover:text-rose-600 transition p-1"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="text-[11px] text-[#77716A] mt-0.5 space-x-2">
                        {item.selectedSize && <span>Size: {item.selectedSize}</span>}
                        {item.selectedColor && <span>Color: {item.selectedColor}</span>}
                      </div>

                      <div className="mt-1">
                        <span className="text-xs font-semibold text-[#24211F]">
                          {formatPKR(item.unitPrice)}
                        </span>
                        {item.product.discountPrice && (
                          <span className="text-[10px] text-[#77716A] line-through ml-1.5">
                            {formatPKR(item.product.price)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quantity Stepper */}
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#FAF8F3]">
                      <div className="flex items-center border border-[#E8E1D8] bg-[#FAF8F3]">
                        <button
                          onClick={() => updateQuantity(item.productId, item.quantity - 1, item.selectedSize, item.selectedColor)}
                          className="p-1 hover:text-[#C5A46D] transition"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="px-2 text-xs font-semibold text-[#24211F]">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.productId, item.quantity + 1, item.selectedSize, item.selectedColor)}
                          className="p-1 hover:text-[#C5A46D] transition"
                          disabled={item.quantity >= (item.product.stock || 999)}
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <span className="text-xs font-semibold text-[#24211F]">
                        {formatPKR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Summary & Checkout */}
          {cart.length > 0 && (
            <div className="p-6 bg-white border-t border-[#E8E1D8] space-y-4">
              {/* Coupon Form */}
              <form onSubmit={handleApply} className="space-y-1">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-[#77716A] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Coupon Code (e.g. NAFASAT10)"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF8F3] border border-[#E8E1D8] uppercase tracking-wider focus:outline-none focus:border-[#C5A46D]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isApplyingCoupon || !couponInput.trim()}
                    className="px-4 py-2 bg-[#24211F] text-[#FAF8F3] text-xs font-medium uppercase tracking-wider hover:bg-[#C5A46D] transition disabled:opacity-50"
                  >
                    Apply
                  </button>
                </div>
                {couponError && <p className="text-[11px] text-rose-600 pl-1">{couponError}</p>}
                {couponSuccess && <p className="text-[11px] text-emerald-700 pl-1">{couponSuccess}</p>}
              </form>

              {/* Applied Coupon Badge */}
              {appliedCoupon && (
                <div className="flex items-center justify-between p-2 bg-[#F3EEE7] border border-[#C5A46D]/40 text-xs">
                  <span className="flex items-center gap-1.5 text-[#24211F] font-medium">
                    <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" />
                    Coupon: <strong>{appliedCoupon.code}</strong> (-{formatPKR(discountAmount)})
                  </span>
                  <button
                    onClick={removeCoupon}
                    className="text-xs text-[#77716A] hover:text-rose-600 underline font-medium"
                  >
                    Remove
                  </button>
                </div>
              )}

              {/* Cost Breakdown */}
              <div className="space-y-1.5 text-xs text-[#77716A] pt-2 border-t border-[#FAF8F3]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#24211F]">{formatPKR(subtotal)}</span>
                </div>

                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Discount Voucher</span>
                    <span>-{formatPKR(discountAmount)}</span>
                  </div>
                )}

                <div className="flex justify-between">
                  <span>Shipping & Delivery</span>
                  <span>
                    {deliveryCharges === 0 ? (
                      <span className="text-emerald-700 font-semibold uppercase">Complimentary</span>
                    ) : (
                      <span className="font-semibold text-[#24211F]">{formatPKR(deliveryCharges)}</span>
                    )}
                  </span>
                </div>

                <div className="flex justify-between text-sm font-semibold text-[#24211F] pt-2 border-t border-[#E8E1D8]">
                  <span>Total</span>
                  <span className="text-base text-[#24211F] font-serif">{formatPKR(finalTotal)}</span>
                </div>
              </div>

              {/* Proceed to Checkout CTA */}
              <button
                onClick={() => {
                  setIsCartDrawerOpen(false);
                  onProceedToCheckout();
                }}
                className="w-full py-3.5 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C5A46D] transition flex items-center justify-center gap-2 shadow-lg"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
