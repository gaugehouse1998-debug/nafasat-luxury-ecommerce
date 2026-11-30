import React, { useState, useEffect } from 'react';
import { StoreSettings, ProductCategory } from '../../types';
import { Shield, Truck, RefreshCw, Phone, Mail, MapPin, MessageCircle, X } from 'lucide-react';

interface FooterProps {
  settings: StoreSettings;
  onSelectCategory: (cat: ProductCategory | 'all') => void;
}

export const Footer: React.FC<FooterProps> = ({ settings, onSelectCategory }) => {
  const [activeModal, setActiveModal] = useState<'privacy' | 'terms' | 'returns' | null>(null);

  useEffect(() => {
    if (!activeModal) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [activeModal]);

  return (
    <footer className="bg-[#24211F] text-[#FAF8F3] pt-16 pb-12 border-t border-[#C5A46D]/30 mt-20">
      {/* Brand Guarantees Strip */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 mb-12 border-b border-white/10">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-center md:text-left">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#FAF8F3]/5 border border-[#C5A46D]/40 text-[#C5A46D]">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-xs uppercase tracking-widest font-semibold text-[#FAF8F3]">
                Nationwide White-Glove
              </h4>
              <p className="text-xs text-[#77716A] mt-0.5">
                Complimentary delivery over Rs. {(settings.freeDeliveryThreshold ?? 5000).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#FAF8F3]/5 border border-[#C5A46D]/40 text-[#C5A46D]">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-xs uppercase tracking-widest font-semibold text-[#FAF8F3]">
                Authenticity Guaranteed
              </h4>
              <p className="text-xs text-[#77716A] mt-0.5">
                Handcrafted 22K plated accents & curated botanical skincare
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#FAF8F3]/5 border border-[#C5A46D]/40 text-[#C5A46D]">
              <RefreshCw className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-xs uppercase tracking-widest font-semibold text-[#FAF8F3]">
                Hassle-Free 7-Day Returns
              </h4>
              <p className="text-xs text-[#77716A] mt-0.5">
                Dedicated luxury concierge support
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="p-3 bg-[#FAF8F3]/5 border border-[#C5A46D]/40 text-[#C5A46D]">
              <MessageCircle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-xs uppercase tracking-widest font-semibold text-[#FAF8F3]">
                WhatsApp Concierge
              </h4>
              <p className="text-xs text-[#77716A] mt-0.5">
                Direct styling advice: {settings.whatsappNumber}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10">
          <div className="md:col-span-2">
            <h2 className="font-serif text-3xl tracking-[0.2em] font-semibold text-[#FAF8F3] mb-2">
              NAFASAT
            </h2>
            <div className="text-[10px] tracking-[0.3em] uppercase text-[#C5A46D] mb-4">
              نفاست • Luxury Pakistani Atelier
            </div>
            <p className="text-xs leading-relaxed text-[#A49F98] max-w-sm">
              Nafasat redefines luxury through the lens of Pakistani heritage. From heirloom Mughal-inspired polki sets to Kashmiri botanical skincare and handcrafted pure raw silk ensembles, each creation is a tribute to enduring grace.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase tracking-wider text-[#77716A]">Payment Options:</span>
              <span className="px-2 py-0.5 bg-[#332E2A] text-[10px] text-[#FAF8F3] font-medium border border-[#E8E1D8]/20">COD</span>
              <span className="px-2 py-0.5 bg-[#332E2A] text-[10px] text-[#FAF8F3] font-medium border border-[#E8E1D8]/20">Bank Transfer</span>
              <span className="px-2 py-0.5 bg-[#332E2A] text-[10px] text-[#FAF8F3] font-medium border border-[#E8E1D8]/20">Easypaisa</span>
              <span className="px-2 py-0.5 bg-[#332E2A] text-[10px] text-[#FAF8F3] font-medium border border-[#E8E1D8]/20">JazzCash</span>
            </div>
          </div>

          <div>
            <h4 className="font-serif text-base tracking-wider text-[#FAF8F3] uppercase mb-4 border-b border-[#C5A46D]/30 pb-2 inline-block">
              Collections
            </h4>
            <ul className="space-y-2 text-xs text-[#A49F98]">
              <li>
                <button
                  onClick={() => onSelectCategory('jewellery')}
                  className="hover:text-[#C5A46D] transition"
                >
                  Fine Jewellery
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectCategory('skincare')}
                  className="hover:text-[#C5A46D] transition"
                >
                  Skincare & Beauty
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectCategory('clothing')}
                  className="hover:text-[#C5A46D] transition"
                >
                  Women's Clothing
                </button>
              </li>
              <li>
                <button
                  onClick={() => onSelectCategory('all')}
                  className="hover:text-[#C5A46D] transition"
                >
                  All Masterpieces
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-base tracking-wider text-[#FAF8F3] uppercase mb-4 border-b border-[#C5A46D]/30 pb-2 inline-block">
              Customer Care
            </h4>
            <ul className="space-y-2 text-xs text-[#A49F98]">
              <li>
                <button
                  onClick={() => setActiveModal('returns')}
                  className="hover:text-[#C5A46D] transition"
                >
                  Return & Exchange Policy
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveModal('privacy')}
                  className="hover:text-[#C5A46D] transition"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveModal('terms')}
                  className="hover:text-[#C5A46D] transition"
                >
                  Terms & Conditions
                </button>
              </li>
              <li>
                <a
                  href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#C5A46D] transition flex items-center gap-1"
                >
                  Track via WhatsApp
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif text-base tracking-wider text-[#FAF8F3] uppercase mb-4 border-b border-[#C5A46D]/30 pb-2 inline-block">
              Atelier & Concierge
            </h4>
            <div className="space-y-3 text-xs text-[#A49F98]">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#C5A46D] shrink-0 mt-0.5" />
                <span>{settings.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#C5A46D] shrink-0" />
                <span>{settings.contactPhone}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#C5A46D] shrink-0" />
                <span>{settings.contactEmail}</span>
              </div>
              <div className="pt-2">
                <a
                  href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}?text=Assalam-o-Alaikum%20Nafasat%2C%20I%20would%20like%20to%20inquire%20about%20your%20luxury%20collection.`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 bg-[#25D366] text-white font-medium text-xs rounded hover:bg-[#20b858] transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  Chat on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-xs text-[#77716A]">
          <p>© {new Date().getFullYear()} NAFASAT LUXURY PAKISTAN. All rights reserved.</p>
          <p className="mt-2 sm:mt-0 font-serif italic text-[#C5A46D]">
            Crafted with refinement for the discerning Pakistani connoisseur.
          </p>
        </div>
      </div>

      {activeModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            activeModal === 'returns'
              ? 'Return & Exchange Policy'
              : activeModal === 'privacy'
              ? 'Privacy Policy'
              : 'Terms & Conditions'
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <div className="bg-[#FAF8F3] text-[#24211F] max-w-lg w-full p-6 border border-[#E8E1D8] shadow-2xl relative">
            <button
              onClick={() => setActiveModal(null)}
              aria-label="Close policy dialog"
              className="absolute top-4 right-4 p-1 text-[#77716A] hover:text-[#24211F]"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-serif text-2xl font-semibold mb-4 text-[#24211F] pr-8">
              {activeModal === 'returns' && 'Return & Exchange Policy'}
              {activeModal === 'privacy' && 'Privacy Policy'}
              {activeModal === 'terms' && 'Terms & Conditions'}
            </h3>
            <div className="text-xs text-[#77716A] leading-relaxed max-h-96 overflow-y-auto space-y-3 pr-2">
              {activeModal === 'returns' && (
                <>
                  <p>{settings.returnPolicy}</p>
                  <p className="font-medium text-[#24211F]">Return Process:</p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Notify our WhatsApp concierge within 7 calendar days of receipt.</li>
                    <li>Items must remain unused with all tags, velvet boxes, and safety seals attached.</li>
                    <li>Our courier partner arranges reverse pickup in major Pakistani cities (Lahore, Karachi, Islamabad).</li>
                    <li>Refunds are processed via Bank Transfer or Easypaisa/JazzCash within 3 business days of item inspection.</li>
                  </ul>
                </>
              )}
              {activeModal === 'privacy' && (
                <>
                  <p>
                    At Nafasat, we treat patron confidentiality with the utmost reverence. Your contact number, shipping coordinates, and order records are protected in our Firebase database and never sold or shared with third-party marketers.
                  </p>
                  <p>
                    Order confirmations and dispatch updates are handled directly through your patron account portal and official Nafasat WhatsApp concierge support.
                  </p>
                </>
              )}
              {activeModal === 'terms' && (
                <>
                  <p>
                    All fine jewellery, pret couture, and artisanal skincare products displayed on NAFASAT are authentic creations crafted to our atelier standards.
                  </p>
                  <p>
                    Prices are listed in Pakistani Rupees (PKR). Cash on Delivery and manual transfer orders are subject to confirmation and courier coverage across Pakistan.
                  </p>
                </>
              )}
            </div>
            <div className="mt-6 text-right">
              <button
                onClick={() => setActiveModal(null)}
                className="px-5 py-2 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-wider font-medium hover:bg-[#C5A46D] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
