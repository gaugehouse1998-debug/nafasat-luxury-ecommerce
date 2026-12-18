import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Package,
  Heart,
  LogOut,
  MapPin,
  Lock,
  Mail,
  ShieldCheck,
  CheckCircle,
  Truck,
  Clock,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWishlist } from '../../context/WishlistContext';
import { Product, Order, Address, OrderStatus } from '../../types';
import { formatPKR, formatDate } from '../../utils/format';
import { getUserOrders, saveUserProfile } from '../../services/storeService';
import { PAKISTAN_CITIES } from '../../data/initialData';
import { isPreviewHost } from '../../utils/diagnostics';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  allProducts: Product[];
  onOpenProduct: (p: Product) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  allProducts,
  onOpenProduct,
}) => {
  const {
    currentUser,
    userProfile,
    isAdmin,
    signInWithEmail,
    signUpWithEmail,
    sendResetEmail,
    logout,
    refreshProfile,
  } = useAuth();

  const { wishlist, toggleWishlist } = useWishlist();

  // Navigation tab
  const [activeTab, setActiveTab] = useState<'orders' | 'wishlist' | 'profile' | 'auth'>('orders');

  // Auth form state
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const changeAuthMode = (mode: 'login' | 'register' | 'forgot') => {
    setAuthMode(mode);
    setAuthError('');
    setAuthSuccess('');
  };

  // Orders
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Profile form
  const [displayName, setDisplayName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [newAddress, setNewAddress] = useState<Address>({
    id: '',
    fullName: '',
    phone: '',
    addressLine: '',
    city: 'Lahore',
    postalCode: '',
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  useEffect(() => {
    let active = true;

    if (!currentUser) {
      setActiveTab('auth');
      setOrders([]);
      setSelectedOrder(null);
      setIsLoadingOrders(false);
      setDisplayName('');
      setPhoneNumber('');
      return () => {
        active = false;
      };
    }

    const accountUid = currentUser.uid;
    setActiveTab('orders');
    setOrders([]);
    setSelectedOrder(null);
    setDisplayName(userProfile?.displayName || currentUser.displayName || '');
    setPhoneNumber(userProfile?.phoneNumber || '');
    setIsLoadingOrders(true);

    getUserOrders(accountUid)
      .then((userOrders) => {
        if (active) setOrders(userOrders);
      })
      .catch((err) => {
        console.warn('Orders load note:', err);
      })
      .finally(() => {
        if (active) setIsLoadingOrders(false);
      });

    return () => {
      // Ignore a previous account's delayed response after logout or account switching.
      active = false;
    };
  }, [
    currentUser?.uid,
    currentUser?.displayName,
    userProfile?.displayName,
    userProfile?.phoneNumber,
  ]);

  useEffect(() => {
    if (isOpen && !currentUser) {
      setAuthMode('login');
      setAuthError('');
      setAuthSuccess('');
      setAuthPassword('');
    }
  }, [isOpen, currentUser?.uid]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    if (isPreviewHost()) {
      setAuthError(
        'Patron sign-in and credential forms are disabled on the GitHub Pages preview. Please visit the official Firebase Hosting storefront.'
      );
      return;
    }
    setIsAuthLoading(true);

    try {
      if (authMode === 'login') {
        await signInWithEmail(authEmail, authPassword);
      } else if (authMode === 'register') {
        if (!authName.trim()) {
          setAuthError('Please enter your full name.');
          setIsAuthLoading(false);
          return;
        }
        await signUpWithEmail(authEmail, authPassword, authName);
      } else if (authMode === 'forgot') {
        await sendResetEmail(authEmail);
        setAuthSuccess('Password reset link sent to your email.');
      }
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Authentication failed. Please check your details and try again.'
      );
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (isPreviewHost()) {
      setProfileMsg('Profile updates are disabled on the GitHub Pages visual preview.');
      return;
    }
    setIsSavingProfile(true);
    setProfileMsg('');

    try {
      const updatedAddresses = [...(userProfile?.addresses || [])];
      if (newAddress.addressLine && newAddress.fullName) {
        updatedAddresses.push({
          ...newAddress,
          id: `addr-${Date.now()}`,
        });
      }

      await saveUserProfile({
        uid: currentUser.uid,
        email: currentUser.email || '',
        displayName: displayName.trim(),
        phoneNumber: phoneNumber.trim(),
        role: isAdmin && userProfile?.role === 'admin' ? 'admin' : 'customer',
        addresses: updatedAddresses,
      });

      await refreshProfile();
      setProfileMsg('Profile and addresses updated successfully.');
      setNewAddress({
        id: '',
        fullName: '',
        phone: '',
        addressLine: '',
        city: 'Lahore',
        postalCode: '',
      });
    } catch {
      setProfileMsg('Could not save profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const wishlistProducts = allProducts.filter((p) => wishlist.includes(p.id));

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case 'Delivered':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'Shipped':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'Processing':
      case 'Confirmed':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'Cancelled':
      case 'Returned':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      default:
        return 'bg-stone-100 text-stone-800 border-stone-300';
    }
  };

  const statusSteps: OrderStatus[] = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Patron Account Portal"
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center animate-in fade-in duration-200"
    >
      <div className="bg-[#FAF8F3] border border-[#E8E1D8] shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto my-auto relative flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-[#E8E1D8] bg-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <User className="w-5 h-5 text-[#C5A46D]" />
            <div>
              <h3 className="font-serif text-xl font-semibold text-[#24211F]">
                {currentUser ? `Welcome, ${currentUser.displayName || 'Patron'}` : 'Patron Account Portal'}
              </h3>
              <div className="text-[10px] uppercase tracking-widest text-[#77716A]">
                {currentUser ? currentUser.email : 'Log in to manage orders, wishlist & addresses'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {currentUser && (
              <button
                onClick={logout}
                className="p-2 text-[#77716A] hover:text-rose-600 transition flex items-center gap-1 text-xs"
                title="Log Out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close Account Modal"
              className="p-2 text-[#77716A] hover:text-[#24211F]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* If Not Logged In -> Show Auth Screen */}
        {!currentUser ? (
          <div className="p-6 sm:p-12 max-w-md mx-auto w-full">
            <div className="text-center mb-8">
              <h4 className="font-serif text-2xl font-medium text-[#24211F]">
                {authMode === 'login' && 'Sign In to Nafasat'}
                {authMode === 'register' && 'Create Patron Account'}
                {authMode === 'forgot' && 'Reset Password'}
              </h4>
              <p className="text-xs text-[#77716A] mt-1">
                Access your orders, saved addresses, and tailored luxury rewards.
              </p>
            </div>

            {authError && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                {authError}
              </div>
            )}
            {authSuccess && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                {authSuccess}
              </div>
            )}



            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authMode === 'register' && (
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Areeba Farooq"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full p-2.5 text-xs bg-white border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="patron@gmail.com"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full p-2.5 text-xs bg-white border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                />
              </div>

              {authMode !== 'forgot' && (
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                    Password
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
              )}

              <button
                type="submit"
                disabled={isAuthLoading}
                className="w-full py-3 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C5A46D] transition shadow disabled:opacity-50 mt-4"
              >
                {isAuthLoading ? 'Processing...' : authMode === 'login' ? 'Sign In' : authMode === 'register' ? 'Register Account' : 'Send Reset Link'}
              </button>
            </form>

            <div className="mt-6 text-center text-xs space-y-2 text-[#77716A]">
              {authMode === 'login' ? (
                <>
                  <div>
                    Don't have an account?{' '}
                    <button
                      onClick={() => changeAuthMode('register')}
                      className="text-[#C5A46D] font-semibold hover:underline"
                    >
                      Create one
                    </button>
                  </div>
                  <div>
                    <button
                      onClick={() => changeAuthMode('forgot')}
                      className="text-[#77716A] hover:underline text-[11px]"
                    >
                      Forgot your password?
                    </button>
                  </div>
                </>
              ) : (
                <div>
                  Already have an account?{' '}
                  <button
                    onClick={() => changeAuthMode('login')}
                    className="text-[#C5A46D] font-semibold hover:underline"
                  >
                    Sign In
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Logged In Dashboard Tabs */
          <div className="flex-1 flex flex-col">
            {/* Tabs Bar */}
            <div className="flex border-b border-[#E8E1D8] bg-white px-6">
              <button
                onClick={() => {
                  setActiveTab('orders');
                  setSelectedOrder(null);
                }}
                className={`py-3.5 px-4 text-xs uppercase tracking-widest font-semibold flex items-center gap-2 border-b-2 transition ${
                  activeTab === 'orders'
                    ? 'border-[#C5A46D] text-[#24211F]'
                    : 'border-transparent text-[#77716A] hover:text-[#24211F]'
                }`}
              >
                <Package className="w-4 h-4" />
                <span>My Orders ({orders.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('wishlist')}
                className={`py-3.5 px-4 text-xs uppercase tracking-widest font-semibold flex items-center gap-2 border-b-2 transition ${
                  activeTab === 'wishlist'
                    ? 'border-[#C5A46D] text-[#24211F]'
                    : 'border-transparent text-[#77716A] hover:text-[#24211F]'
                }`}
              >
                <Heart className="w-4 h-4" />
                <span>Wishlist ({wishlist.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('profile')}
                className={`py-3.5 px-4 text-xs uppercase tracking-widest font-semibold flex items-center gap-2 border-b-2 transition ${
                  activeTab === 'profile'
                    ? 'border-[#C5A46D] text-[#24211F]'
                    : 'border-transparent text-[#77716A] hover:text-[#24211F]'
                }`}
              >
                <MapPin className="w-4 h-4" />
                <span>Addresses & Profile</span>
              </button>
            </div>

            {/* Tab Contents */}
            <div className="p-6 sm:p-8 flex-1 overflow-y-auto">
              {/* ORDERS TAB */}
              {activeTab === 'orders' && (
                <div>
                  {selectedOrder ? (
                    /* Detailed Order View with Timeline */
                    <div className="space-y-6">
                      <button
                        onClick={() => setSelectedOrder(null)}
                        className="text-xs text-[#C5A46D] hover:underline font-semibold flex items-center gap-1"
                      >
                        ← Back to all orders
                      </button>

                      <div className="bg-white p-6 border border-[#E8E1D8] shadow-sm">
                        <div className="flex flex-wrap justify-between items-start gap-4 border-b border-[#E8E1D8] pb-4">
                          <div>
                            <span className="text-[10px] uppercase tracking-wider text-[#A49F98]">
                              Order Reference
                            </span>
                            <h4 className="font-serif text-2xl font-bold text-[#24211F]">
                              #{selectedOrder.orderNumber}
                            </h4>
                            <span className="text-xs text-[#77716A]">
                              Placed on {formatDate(selectedOrder.createdAt)}
                            </span>
                          </div>

                          <div className="text-right">
                            <span
                              className={`px-3 py-1 text-xs font-semibold border rounded-full inline-block ${getStatusColor(
                                selectedOrder.status
                              )}`}
                            >
                              {selectedOrder.status}
                            </span>
                            {selectedOrder.trackingNumber && (
                              <div className="text-xs font-mono text-[#77716A] mt-1">
                                Tracking: {selectedOrder.trackingNumber}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Order Timeline Visualizer */}
                        <div className="py-6 border-b border-[#E8E1D8]">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#24211F] block mb-4">
                            Delivery Journey
                          </span>
                          <div className="grid grid-cols-5 gap-2 text-center text-[10px]">
                            {statusSteps.map((step, idx) => {
                              const stepIdx = statusSteps.indexOf(selectedOrder.status);
                              const isPastOrCurrent = stepIdx >= idx;
                              return (
                                <div key={step} className="flex flex-col items-center">
                                  <div
                                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs mb-1.5 transition ${
                                      isPastOrCurrent
                                        ? 'bg-[#C5A46D] text-white font-bold'
                                        : 'bg-[#E8E1D8] text-[#77716A]'
                                    }`}
                                  >
                                    {isPastOrCurrent ? '✓' : idx + 1}
                                  </div>
                                  <span
                                    className={`font-medium ${
                                      isPastOrCurrent ? 'text-[#24211F]' : 'text-[#A49F98]'
                                    }`}
                                  >
                                    {step}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Items */}
                        <div className="py-4 space-y-3 border-b border-[#E8E1D8]">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#24211F] block">
                            Creations
                          </span>
                          {selectedOrder.items.map((item, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-3">
                                <img
                                  src={item.image}
                                  alt={item.title}
                                  className="w-12 h-14 object-cover border"
                                />
                                <div>
                                  <div className="font-serif font-medium text-[#24211F]">
                                    {item.title}
                                  </div>
                                  <div className="text-[11px] text-[#77716A]">
                                    Qty: {item.quantity} {item.selectedSize && `• Size: ${item.selectedSize}`}
                                  </div>
                                </div>
                              </div>
                              <span className="font-semibold text-[#24211F]">
                                {formatPKR(item.price * item.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Totals */}
                        <div className="pt-4 text-xs space-y-1.5 text-[#77716A]">
                          <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span className="font-semibold text-[#24211F]">
                              {formatPKR(selectedOrder.subtotal)}
                            </span>
                          </div>
                          {selectedOrder.discount > 0 && (
                            <div className="flex justify-between text-emerald-700">
                              <span>Discount</span>
                              <span>-{formatPKR(selectedOrder.discount)}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span>Delivery</span>
                            <span>{formatPKR(selectedOrder.deliveryCharges)}</span>
                          </div>
                          <div className="flex justify-between text-sm font-bold text-[#24211F] pt-2 border-t">
                            <span>Total</span>
                            <span className="font-serif text-base">{formatPKR(selectedOrder.total)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="text-center py-12 text-[#77716A]">
                      <Package className="w-10 h-10 text-[#C5A46D]/40 mx-auto mb-3" />
                      <p className="text-sm font-serif text-[#24211F]">No orders placed yet</p>
                      <p className="text-xs mt-1">
                        When you place an order, its status and tracking reference will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {orders.map((ord) => (
                        <div
                          key={ord.id}
                          onClick={() => setSelectedOrder(ord)}
                          className="p-4 bg-white border border-[#E8E1D8] cursor-pointer hover:border-[#C5A46D] transition flex items-center justify-between shadow-sm group"
                        >
                          <div>
                            <div className="flex items-center gap-3">
                              <span className="font-serif font-semibold text-sm text-[#24211F] group-hover:text-[#C5A46D]">
                                #{ord.orderNumber}
                              </span>
                              <span
                                className={`px-2 py-0.5 text-[10px] font-semibold border rounded-full ${getStatusColor(
                                  ord.status
                                )}`}
                              >
                                {ord.status}
                              </span>
                            </div>
                            <div className="text-xs text-[#77716A] mt-1">
                              {ord.items.length} item(s) • Total: <strong>{formatPKR(ord.total)}</strong> • {formatDate(ord.createdAt)}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 text-xs font-semibold text-[#C5A46D]">
                            <span>View Details</span>
                            <ChevronRight className="w-4 h-4" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* WISHLIST TAB */}
              {activeTab === 'wishlist' && (
                <div>
                  {wishlistProducts.length === 0 ? (
                    <div className="text-center py-12 text-[#77716A]">
                      <Heart className="w-10 h-10 text-[#C5A46D]/40 mx-auto mb-3" />
                      <p className="font-serif text-sm text-[#24211F]">Your wishlist is currently empty</p>
                      <p className="text-xs mt-1">
                        Tap the heart icon on any fine jewellery or pret couture item to save it here.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {wishlistProducts.map((p) => (
                        <div
                          key={p.id}
                          className="p-3 bg-white border border-[#E8E1D8] flex gap-3 relative group"
                        >
                          <img
                            src={p.images[0]}
                            alt={p.title}
                            className="w-20 h-24 object-cover border"
                          />
                          <div className="flex-1 flex flex-col justify-between">
                            <div>
                              <h5 className="font-serif text-xs font-medium text-[#24211F] line-clamp-1">
                                {p.title}
                              </h5>
                              <span className="text-xs font-semibold text-[#24211F] block mt-1">
                                {formatPKR(p.discountPrice ?? p.price)}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                              <button
                                onClick={() => {
                                  onOpenProduct(p);
                                  onClose();
                                }}
                                className="px-3 py-1.5 bg-[#24211F] text-white text-[10px] uppercase font-semibold hover:bg-[#C5A46D] transition"
                              >
                                View Item
                              </button>
                              <button
                                onClick={() => toggleWishlist(p.id)}
                                className="text-xs text-rose-600 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* PROFILE & ADDRESSES TAB */}
              {activeTab === 'profile' && (
                <form onSubmit={handleSaveProfile} className="space-y-6 max-w-xl">
                  {profileMsg && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                      {profileMsg}
                    </div>
                  )}

                  <div className="bg-white p-5 border border-[#E8E1D8] space-y-3">
                    <h4 className="font-serif text-sm font-semibold text-[#24211F]">
                      Personal Details
                    </h4>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#24211F] mb-1">
                        Contact Phone
                      </label>
                      <input
                        type="tel"
                        value={phoneNumber}
                        placeholder="03XX-XXXXXXX"
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        className="w-full p-2.5 text-xs bg-[#FAF8F3] border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                      />
                    </div>
                  </div>

                  {/* Saved Addresses List */}
                  {userProfile?.addresses && userProfile.addresses.length > 0 && (
                    <div className="bg-white p-5 border border-[#E8E1D8] space-y-2">
                      <h4 className="font-serif text-sm font-semibold text-[#24211F] mb-2">
                        Saved Shipping Addresses
                      </h4>
                      {userProfile.addresses.map((addr, idx) => (
                        <div key={idx} className="p-3 bg-[#FAF8F3] border border-[#E8E1D8] text-xs">
                          <div className="font-semibold text-[#24211F]">{addr.fullName} • {addr.phone}</div>
                          <div className="text-[#77716A]">{addr.addressLine}, {addr.city}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add New Address */}
                  <div className="bg-white p-5 border border-[#E8E1D8] space-y-3">
                    <h4 className="font-serif text-sm font-semibold text-[#24211F]">
                      Add New Delivery Address
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Recipient Name"
                        value={newAddress.fullName}
                        onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                        className="p-2 text-xs bg-[#FAF8F3] border border-[#E8E1D8]"
                      />
                      <input
                        type="tel"
                        placeholder="Phone (0300...)"
                        value={newAddress.phone}
                        onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                        className="p-2 text-xs bg-[#FAF8F3] border border-[#E8E1D8]"
                      />
                    </div>
                    <input
                      type="text"
                      placeholder="Complete Street / House Address"
                      value={newAddress.addressLine}
                      onChange={(e) => setNewAddress({ ...newAddress, addressLine: e.target.value })}
                      className="w-full p-2 text-xs bg-[#FAF8F3] border border-[#E8E1D8]"
                    />
                    <select
                      value={newAddress.city}
                      onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                      className="w-full p-2 text-xs bg-[#FAF8F3] border border-[#E8E1D8]"
                    >
                      {PAKISTAN_CITIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="px-6 py-3 bg-[#24211F] text-white text-xs uppercase tracking-wider font-semibold hover:bg-[#C5A46D] transition"
                  >
                    {isSavingProfile ? 'Saving...' : 'Save Profile Changes'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
