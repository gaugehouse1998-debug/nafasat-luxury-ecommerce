import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  Printer,
  MessageCircle,
  Truck,
  Building2,
  Smartphone,
  Sparkles,
  ArrowRight,
  Lock,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { StoreSettings, PaymentMethod, Order } from '../../types';
import { formatPKR, formatDate } from '../../utils/format';
import { PAKISTAN_CITIES } from '../../data/initialData';
import { createSecureOrder } from '../../services/storeService';
import { isPreviewHost } from '../../utils/diagnostics';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: StoreSettings;
  onOrderCompleted?: (order: Order) => void;
}

function getEnabledPaymentMethods(settings: StoreSettings): PaymentMethod[] {
  const methods: PaymentMethod[] = [];
  if (settings.codEnabled) methods.push('cod');
  if (settings.bankTransferEnabled && typeof settings.bankDetails === 'string' && settings.bankDetails.trim()) methods.push('bank_transfer');
  if (settings.easypaisaEnabled && typeof settings.easypaisaDetails === 'string' && settings.easypaisaDetails.trim()) methods.push('easypaisa');
  if (settings.jazzcashEnabled && typeof settings.jazzcashDetails === 'string' && settings.jazzcashDetails.trim()) methods.push('jazzcash');
  return methods;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  settings,
  onOrderCompleted,
}) => {
  const {
    cart,
    subtotal,
    deliveryCharges,
    discountAmount,
    appliedCoupon,
    finalTotal,
    clearCart,
  } = useCart();

  const { currentUser, userProfile, signInWithEmail, signUpWithEmail } = useAuth();

  const enabledMethods = useMemo(() => getEnabledPaymentMethods(settings), [settings]);
  const hasEnabledPaymentMethod = enabledMethods.length > 0;

  // Inline auth state for unauthenticated patrons
  const [authTab, setAuthTab] = useState<'login' | 'register'>('register');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Shipping form fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [email, setEmail] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('Lahore');
  const [postalCode, setPostalCode] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  // Payment method (defaults to first enabled channel)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    enabledMethods[0] || 'cod'
  );
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());

  // Order submission state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (enabledMethods.length > 0 && !enabledMethods.includes(paymentMethod)) {
      setPaymentMethod(enabledMethods[0]);
    }
  }, [enabledMethods, paymentMethod]);

  useEffect(() => {
    if (isOpen) {
      setCompletedOrder(null);
      setErrorMessage('');
      setIdempotencyKey(createIdempotencyKey());
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (currentUser) {
      setFullName(userProfile?.displayName || currentUser.displayName || '');
      setEmail(currentUser.email || '');
      setPhone(userProfile?.phoneNumber || '');
      setWhatsapp(userProfile?.phoneNumber || '');

      if (userProfile?.addresses && userProfile.addresses.length > 0) {
        const defaultAddr = userProfile.addresses[0];
        setAddressLine(defaultAddr.addressLine || '');
        setCity(defaultAddr.city || 'Lahore');
        setPostalCode(defaultAddr.postalCode || '');
      }
    }
  }, [currentUser, userProfile]);

  if (!isOpen) return null;

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (sameAsPhone) {
      setWhatsapp(val);
    }
  };

  const handleInlineAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (isPreviewHost()) {
      setAuthError(
        'Customer sign-in and account creation are disabled on the GitHub Pages preview. Please use our official Firebase Hosting storefront.'
      );
      return;
    }
    setAuthLoading(true);

    try {
      if (authTab === 'login') {
        await signInWithEmail(authEmail, authPassword);
      } else {
        if (!authName.trim()) {
          setAuthError('Please provide your full name.');
          setAuthLoading(false);
          return;
        }
        await signUpWithEmail(authEmail, authPassword, authName);
      }
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Authentication failed. Please check your credentials.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');

    if (isPreviewHost()) {
      setErrorMessage(
        'Commercial checkout and order collection are disabled on the GitHub Pages visual preview. Please place orders on our official Firebase Hosting storefront.'
      );
      return;
    }

    if (!currentUser) {
      setErrorMessage('Please sign in or create your Nafasat account to complete your order.');
      return;
    }

    if (cart.length === 0) {
      setErrorMessage('Your shopping bag is empty.');
      return;
    }

    if (!hasEnabledPaymentMethod) {
      setErrorMessage(
        'Checkout is temporarily paused because no payment methods are currently enabled.'
      );
      return;
    }

    if (!enabledMethods.includes(paymentMethod)) {
      setErrorMessage('Selected payment method is unavailable. Please choose an enabled option.');
      return;
    }

    if (!fullName.trim()) {
      setErrorMessage('Please provide your full recipient name.');
      return;
    }

    if (!phone.trim() || phone.replace(/[^0-9]/g, '').length < 10) {
      setErrorMessage('Please provide a valid Pakistani contact number (e.g. 0300 1234567).');
      return;
    }

    if (!addressLine.trim()) {
      setErrorMessage('Please provide your complete shipping coordinates.');
      return;
    }

    setIsSubmitting(true);

    try {
      const orderPayload = {
        idempotencyKey,
        customer: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          whatsapp: (sameAsPhone ? phone : whatsapp).trim(),
          email: currentUser.email || email.trim(),
        },
        shippingAddress: {
          addressLine: addressLine.trim(),
          city: city.trim(),
          postalCode: postalCode.trim() || undefined,
        },
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          selectedSize: item.selectedSize,
          selectedColor: item.selectedColor,
        })),
        couponCode: appliedCoupon?.code,
        paymentMethod,
        notes: orderNotes.trim() || undefined,
      };

      const placed = await createSecureOrder(orderPayload, currentUser);
      setCompletedOrder(placed);
      clearCart();
      setIdempotencyKey(createIdempotencyKey());

      try {
        confetti({
          particleCount: 90,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#C5A46D', '#24211F', '#E8E1D8', '#10B981'],
        });
      } catch {
        // ignore if canvas unavailable
      }

      if (onOrderCompleted) {
        onOrderCompleted(placed);
      }
    } catch (err: unknown) {
      console.error('Order creation error:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'Unable to place order. Please review your details or contact our WhatsApp concierge.';
      setErrorMessage(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintInvoice = () => {
    window.print();
  };

  const handleWhatsAppConfirm = () => {
    if (!completedOrder) return;
    const cleanNumber = (settings.whatsappNumber || '+923008472910').replace(/[^0-9]/g, '');
    const itemsList = completedOrder.items
      .map(
        (item) =>
          `• ${item.quantity}x ${item.title} (${formatPKR(item.price * item.quantity)})`
      )
      .join('\n');

    const msg = `*NAFASAT ORDER CONFIRMATION*\n\n*Order ID:* ${completedOrder.orderNumber}\n*Patron:* ${completedOrder.customer.fullName}\n*Phone:* ${completedOrder.customer.phone}\n*City:* ${completedOrder.shippingAddress.city}\n*Address:* ${completedOrder.shippingAddress.addressLine}\n\n*Items Ordered:*\n${itemsList}\n\n*Subtotal:* ${formatPKR(completedOrder.subtotal)}\n*Discount:* -${formatPKR(completedOrder.discount)}\n*Delivery:* ${completedOrder.deliveryCharges === 0 ? 'Complimentary' : formatPKR(completedOrder.deliveryCharges)}\n*Total Due:* ${formatPKR(completedOrder.total)}\n*Payment Method:* ${completedOrder.paymentMethod.toUpperCase()}\n\nPlease confirm dispatch. Thank you!`;

    window.open(
      `https://wa.me/${cleanNumber}?text=${encodeURIComponent(msg)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Secure Luxury Checkout"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center animate-in fade-in duration-200"
    >
      <div className="bg-[#FAF8F3] border border-[#E8E1D8] shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto my-auto relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2 text-[#77716A] hover:text-[#24211F] bg-white/80 rounded-full transition shadow"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {completedOrder ? (
          <div className="p-6 sm:p-12 text-center print:p-0">
            <div className="w-16 h-16 bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.25em] text-[#C5A46D] font-semibold mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Order Confirmed & Logged</span>
            </div>

            <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#24211F]">
              Thank You, {completedOrder.customer.fullName}
            </h2>

            <p className="text-xs sm:text-sm text-[#77716A] max-w-md mx-auto mt-2 leading-relaxed">
              Your official order reference is{' '}
              <strong className="text-[#24211F] font-mono text-sm sm:text-base">
                #{completedOrder.orderNumber}
              </strong>
              . This order is securely registered to your patron account ({completedOrder.customer.email}).
            </p>

            <div className="mt-8 p-6 bg-white border border-[#E8E1D8] text-left max-w-2xl mx-auto shadow-sm">
              <div className="flex justify-between items-start border-b border-[#E8E1D8] pb-4 mb-4">
                <div>
                  <h3 className="font-serif text-2xl font-bold tracking-widest text-[#24211F]">
                    NAFASAT
                  </h3>
                  <div className="text-[10px] uppercase tracking-wider text-[#C5A46D]">
                    Official Order Summary
                  </div>
                  <div className="text-[11px] text-[#77716A] mt-1">
                    Date: {formatDate(completedOrder.createdAt)}
                  </div>
                </div>

                <div className="text-right text-xs">
                  <div className="font-semibold text-[#24211F]">
                    Order #{completedOrder.orderNumber}
                  </div>
                  <div className="text-[#77716A]">Status: {completedOrder.status}</div>
                  <div className="text-[#77716A] uppercase font-medium">
                    Payment: {completedOrder.paymentMethod}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-[#77716A] border-b border-[#E8E1D8] pb-4 mb-4">
                <div>
                  <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-1">
                    Recipient Coordinates
                  </span>
                  <div>{completedOrder.customer.fullName}</div>
                  <div>Phone: {completedOrder.customer.phone}</div>
                  <div>WhatsApp: {completedOrder.customer.whatsapp}</div>
                  <div>Email: {completedOrder.customer.email}</div>
                </div>
                <div>
                  <span className="font-semibold text-[#24211F] block uppercase tracking-wider mb-1">
                    Shipping Destination
                  </span>
                  <div>{completedOrder.shippingAddress.addressLine}</div>
                  <div>{completedOrder.shippingAddress.city}, Pakistan</div>
                  {completedOrder.shippingAddress.postalCode && (
                    <div>Postal Code: {completedOrder.shippingAddress.postalCode}</div>
                  )}
                </div>
              </div>

              <div className="space-y-3 border-b border-[#E8E1D8] pb-4 mb-4">
                <span className="font-semibold text-xs text-[#24211F] block uppercase tracking-wider">
                  Ordered Creations
                </span>
                {completedOrder.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center text-xs">
                    <div>
                      <span className="font-medium text-[#24211F]">{item.title}</span>
                      <span className="text-[#77716A] ml-2 text-[11px]">
                        x{item.quantity} {item.selectedSize && `(${item.selectedSize})`}
                      </span>
                    </div>
                    <span className="font-semibold text-[#24211F]">
                      {formatPKR(item.price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 text-xs text-[#77716A]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="text-[#24211F] font-semibold">
                    {formatPKR(completedOrder.subtotal)}
                  </span>
                </div>
                {completedOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount Voucher</span>
                    <span>-{formatPKR(completedOrder.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Shipping & Handling</span>
                  <span>
                    {completedOrder.deliveryCharges === 0
                      ? 'Complimentary'
                      : formatPKR(completedOrder.deliveryCharges)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-[#24211F] pt-2 border-t border-[#E8E1D8]">
                  <span>Total Amount Due</span>
                  <span className="font-serif text-base text-[#24211F]">
                    {formatPKR(completedOrder.total)}
                  </span>
                </div>
              </div>

              {completedOrder.paymentMethod === 'bank_transfer' && (
                <div className="mt-4 p-3 bg-[#FAF8F3] border border-[#E8E1D8] text-xs">
                  <span className="font-semibold text-[#24211F] block mb-1">
                    Bank Transfer Details (Manual Verification):
                  </span>
                  <pre className="text-[11px] text-[#77716A] whitespace-pre-line font-sans">
                    {settings.bankDetails}
                  </pre>
                  <p className="text-[10px] text-[#C5A46D] mt-2">
                    Please send your transfer receipt to WhatsApp: {settings.whatsappNumber}
                  </p>
                </div>
              )}

              {(completedOrder.paymentMethod === 'easypaisa' ||
                completedOrder.paymentMethod === 'jazzcash') && (
                <div className="mt-4 p-3 bg-[#FAF8F3] border border-[#E8E1D8] text-xs">
                  <span className="font-semibold text-[#24211F] block mb-1">
                    {completedOrder.paymentMethod === 'easypaisa' ? 'Easypaisa' : 'JazzCash'} Manual Transfer Account:
                  </span>
                  <pre className="text-[11px] text-[#77716A] whitespace-pre-line font-sans">
                    {completedOrder.paymentMethod === 'easypaisa'
                      ? settings.easypaisaDetails
                      : settings.jazzcashDetails}
                  </pre>
                  <p className="text-[10px] text-[#C5A46D] mt-2">
                    Share your transaction reference via WhatsApp ({settings.whatsappNumber}) to confirm dispatch.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4 print:hidden">
              <button
                onClick={handleWhatsAppConfirm}
                className="px-6 py-3 bg-[#25D366] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#20bd59] transition flex items-center gap-2 shadow"
              >
                <MessageCircle className="w-4 h-4 fill-white" />
                <span>Confirm Order on WhatsApp</span>
              </button>

              <button
                onClick={handlePrintInvoice}
                className="px-6 py-3 bg-white border border-[#24211F] text-[#24211F] text-xs uppercase tracking-wider font-semibold hover:bg-[#24211F] hover:text-[#FAF8F3] transition flex items-center gap-2 shadow-sm"
              >
                <Printer className="w-4 h-4" />
                <span>Print Order Summary</span>
              </button>

              <button
                onClick={onClose}
                className="px-6 py-3 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-wider font-semibold hover:bg-[#C5A46D] transition"
              >
                Continue Browsing
              </button>
            </div>
          </div>
        ) : !currentUser ? (
          <div className="p-8 sm:p-12 max-w-lg mx-auto text-center space-y-6">
            <div className="w-14 h-14 bg-[#F3EEE7] border border-[#C5A46D]/40 text-[#C5A46D] rounded-full flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>

            <div>
              <div className="text-[10px] uppercase tracking-[0.3em] font-semibold text-[#C5A46D] mb-1">
                Patron Verification Required
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#24211F]">
                Please sign in or create your Nafasat account to complete your order.
              </h2>
              <p className="text-xs text-[#77716A] mt-2">
                Your luxury bag items ({cart.length}) and voucher are safely preserved.
              </p>
            </div>

            {authError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs text-left flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <div className="flex border border-[#E8E1D8] bg-white p-1">
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`flex-1 py-2 text-xs uppercase tracking-wider font-semibold transition ${
                  authTab === 'register'
                    ? 'bg-[#24211F] text-[#FAF8F3]'
                    : 'text-[#77716A] hover:text-[#24211F]'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`flex-1 py-2 text-xs uppercase tracking-wider font-semibold transition ${
                  authTab === 'login'
                    ? 'bg-[#24211F] text-[#FAF8F3]'
                    : 'text-[#77716A] hover:text-[#24211F]'
                }`}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={handleInlineAuth} className="space-y-3.5 text-left">
              {authTab === 'register' && (
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mahnoor Tariq"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full p-2.5 text-xs bg-white border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="patron@example.com"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full p-2.5 text-xs bg-white border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                  Password *
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full p-2.5 text-xs bg-white border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3.5 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C5A46D] transition shadow disabled:opacity-50 mt-4 flex items-center justify-center gap-2"
              >
                <span>
                  {authLoading
                    ? 'Verifying...'
                    : authTab === 'register'
                    ? 'Create Account & Continue'
                    : 'Sign In & Continue'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-2 text-[11px] text-[#77716A]">
              By proceeding, you unlock order history tracking and verified purchase records.
            </div>
          </div>
        ) : (
          <div className="p-6 sm:p-10">
            <div className="border-b border-[#E8E1D8] pb-4 mb-6 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-[0.3em] font-semibold text-[#C5A46D]">
                  White-Glove Nationwide Dispatch
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#24211F]">
                  Secure Luxury Checkout
                </h2>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs bg-emerald-50 text-emerald-800 px-3 py-1 border border-emerald-200">
                <UserCheck className="w-4 h-4" />
                <span>
                  Patron: <strong>{currentUser.email}</strong>
                </span>
              </div>
            </div>

            {errorMessage && (
              <div className="mb-6 p-3 bg-rose-50 border border-rose-300 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-6">
                <div className="bg-white p-5 border border-[#E8E1D8]">
                  <h3 className="font-serif text-base font-semibold text-[#24211F] mb-4 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#24211F] text-white text-[10px] flex items-center justify-center">
                      1
                    </span>
                    <span>Recipient Coordinates</span>
                  </h3>

                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Mahnoor Tariq"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                          Mobile Number * (Pakistan)
                        </label>
                        <input
                          type="tel"
                          required
                          placeholder="03XX-XXXXXXX"
                          value={phone}
                          onChange={(e) => handlePhoneChange(e.target.value)}
                          className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                          Account Email
                        </label>
                        <input
                          type="email"
                          disabled
                          value={currentUser.email || ''}
                          className="w-full p-2.5 text-xs bg-stone-100 border border-[#E8E1D8] text-[#77716A] cursor-not-allowed"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="flex items-center gap-2 text-xs text-[#77716A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sameAsPhone}
                          onChange={(e) => {
                            setSameAsPhone(e.target.checked);
                            if (e.target.checked) setWhatsapp(phone);
                          }}
                          className="rounded text-[#C5A46D] focus:ring-0"
                        />
                        <span>WhatsApp number is the same as mobile number</span>
                      </label>
                      {!sameAsPhone && (
                        <input
                          type="tel"
                          placeholder="WhatsApp Number (e.g. 0300 1234567)"
                          value={whatsapp}
                          onChange={(e) => setWhatsapp(e.target.value)}
                          className="w-full mt-2 p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                        />
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 border border-[#E8E1D8]">
                  <h3 className="font-serif text-base font-semibold text-[#24211F] mb-4 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#24211F] text-white text-[10px] flex items-center justify-center">
                      2
                    </span>
                    <span>Shipping Coordinates</span>
                  </h3>

                  <div className="space-y-3.5">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                        Complete Delivery Address *
                      </label>
                      <textarea
                        rows={2}
                        required
                        placeholder="House / Apartment #, Street, Phase / Block, Sector"
                        value={addressLine}
                        onChange={(e) => setAddressLine(e.target.value)}
                        className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                          City (Pakistan) *
                        </label>
                        <select
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                        >
                          {PAKISTAN_CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                          Postal Code (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 54000"
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                        Order & Delivery Notes (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Call before delivery, gift packaging requested"
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 border border-[#E8E1D8]">
                  <h3 className="font-serif text-base font-semibold text-[#24211F] mb-4 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[#24211F] text-white text-[10px] flex items-center justify-center">
                      3
                    </span>
                    <span>Payment Method</span>
                  </h3>

                  {!hasEnabledPaymentMethod ? (
                    <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                      No payment methods are currently enabled for online checkout. Please contact our WhatsApp concierge ({settings.whatsappNumber}) to arrange your order.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {settings.codEnabled && (
                        <label
                          className={`flex items-start gap-3 p-3.5 border cursor-pointer transition ${
                            paymentMethod === 'cod'
                              ? 'border-[#C5A46D] bg-[#F3EEE7]'
                              : 'border-[#E8E1D8] hover:border-[#C5A46D]/60'
                          }`}
                        >
                          <input
                            type="radio"
                            name="payment"
                            value="cod"
                            checked={paymentMethod === 'cod'}
                            onChange={() => setPaymentMethod('cod')}
                            className="mt-1 text-[#C5A46D]"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <Truck className="w-4 h-4 text-[#24211F]" />
                              <span className="font-semibold text-xs text-[#24211F]">
                                Cash on Delivery (COD)
                              </span>
                              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-semibold uppercase">
                                Nationwide Dispatch
                              </span>
                            </div>
                            <p className="text-[11px] text-[#77716A] mt-1">
                              Pay in cash upon doorstep delivery.
                            </p>
                          </div>
                        </label>
                      )}

                      {settings.bankTransferEnabled && (
                        <label
                          className={`flex items-start gap-3 p-3.5 border cursor-pointer transition ${
                            paymentMethod === 'bank_transfer'
                              ? 'border-[#C5A46D] bg-[#F3EEE7]'
                              : 'border-[#E8E1D8] hover:border-[#C5A46D]/60'
                          }`}
                        >
                          <input
                            type="radio"
                            name="payment"
                            value="bank_transfer"
                            checked={paymentMethod === 'bank_transfer'}
                            onChange={() => setPaymentMethod('bank_transfer')}
                            className="mt-1 text-[#C5A46D]"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <Building2 className="w-4 h-4 text-[#24211F]" />
                              <span className="font-semibold text-xs text-[#24211F]">
                                Direct Bank Transfer (Manual Verification)
                              </span>
                            </div>
                            <p className="text-[11px] text-[#77716A] mt-1">
                              Bank account details are provided after order submission; transfer confirmation is shared via WhatsApp.
                            </p>
                          </div>
                        </label>
                      )}

                      {settings.easypaisaEnabled && (
                        <label
                          className={`flex items-start gap-3 p-3.5 border cursor-pointer transition ${
                            paymentMethod === 'easypaisa'
                              ? 'border-[#C5A46D] bg-[#F3EEE7]'
                              : 'border-[#E8E1D8] hover:border-[#C5A46D]/60'
                          }`}
                        >
                          <input
                            type="radio"
                            name="payment"
                            value="easypaisa"
                            checked={paymentMethod === 'easypaisa'}
                            onChange={() => setPaymentMethod('easypaisa')}
                            className="mt-1 text-[#C5A46D]"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <Smartphone className="w-4 h-4 text-emerald-600" />
                              <span className="font-semibold text-xs text-[#24211F]">
                                Easypaisa Mobile Wallet (Manual Transfer)
                              </span>
                            </div>
                            <p className="text-[11px] text-[#77716A] mt-1">
                              Wallet transfer instructions are provided after order submission for manual verification.
                            </p>
                          </div>
                        </label>
                      )}

                      {settings.jazzcashEnabled && (
                        <label
                          className={`flex items-start gap-3 p-3.5 border cursor-pointer transition ${
                            paymentMethod === 'jazzcash'
                              ? 'border-[#C5A46D] bg-[#F3EEE7]'
                              : 'border-[#E8E1D8] hover:border-[#C5A46D]/60'
                          }`}
                        >
                          <input
                            type="radio"
                            name="payment"
                            value="jazzcash"
                            checked={paymentMethod === 'jazzcash'}
                            onChange={() => setPaymentMethod('jazzcash')}
                            className="mt-1 text-[#C5A46D]"
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <Smartphone className="w-4 h-4 text-rose-600" />
                              <span className="font-semibold text-xs text-[#24211F]">
                                JazzCash Mobile Wallet (Manual Transfer)
                              </span>
                            </div>
                            <p className="text-[11px] text-[#77716A] mt-1">
                              Wallet transfer instructions are provided after order submission for manual verification.
                            </p>
                          </div>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <div className="bg-white p-5 border border-[#E8E1D8]">
                  <h3 className="font-serif text-base font-semibold text-[#24211F] mb-4">
                    Order Summary ({cart.length})
                  </h3>

                  <div className="max-h-56 overflow-y-auto divide-y divide-[#E8E1D8] pr-1">
                    {cart.map((item) => (
                      <div
                        key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`}
                        className="py-2.5 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={item.product.images[0]}
                            alt={item.product.title}
                            className="w-10 h-12 object-cover border"
                          />
                          <div>
                            <div className="font-serif text-[#24211F] font-medium line-clamp-1">
                              {item.product.title}
                            </div>
                            <div className="text-[10px] text-[#77716A]">
                              Qty: {item.quantity}{' '}
                              {item.selectedSize && `• Size: ${item.selectedSize}`}
                            </div>
                          </div>
                        </div>

                        <span className="font-semibold text-[#24211F]">
                          {formatPKR(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 pt-4 border-t border-[#E8E1D8] space-y-2 text-xs text-[#77716A]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-semibold text-[#24211F]">{formatPKR(subtotal)}</span>
                    </div>

                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700 font-medium">
                        <span>Voucher ({appliedCoupon?.code})</span>
                        <span>-{formatPKR(discountAmount)}</span>
                      </div>
                    )}

                    <div className="flex justify-between">
                      <span>White-Glove Delivery</span>
                      <span>
                        {deliveryCharges === 0 ? (
                          <span className="text-emerald-700 font-semibold uppercase">
                            Complimentary
                          </span>
                        ) : (
                          <span className="font-semibold text-[#24211F]">
                            {formatPKR(deliveryCharges)}
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="flex justify-between text-base font-bold text-[#24211F] pt-3 border-t border-[#E8E1D8]">
                      <span>Final Total</span>
                      <span className="font-serif text-lg text-[#24211F]">
                        {formatPKR(finalTotal)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting || cart.length === 0 || !hasEnabledPaymentMethod}
                    className="w-full mt-6 py-4 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C5A46D] transition flex items-center justify-center gap-2 shadow-xl disabled:opacity-50"
                  >
                    <span>{isSubmitting ? 'Verifying & Placing...' : 'Place Luxury Order'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <div className="mt-4 text-center text-[10px] text-[#77716A] flex items-center justify-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#C5A46D]" />
                    <span>Authenticated Patron Checkout • Server-Verified Pricing</span>
                  </div>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
