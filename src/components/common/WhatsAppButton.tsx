import React, { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';

interface WhatsAppButtonProps {
  whatsappNumber: string;
}

export const WhatsAppButton: React.FC<WhatsAppButtonProps> = ({ whatsappNumber }) => {
  const [showTooltip, setShowTooltip] = useState(true);
  const cleanNumber = (whatsappNumber || '+923008472910').replace(/[^0-9]/g, '');
  const message = encodeURIComponent(
    'Assalam-o-Alaikum Nafasat Atelier! I would like to inquire about your luxury collection, availability, and ordering assistance.'
  );
  const whatsappUrl = `https://wa.me/${cleanNumber}?text=${message}`;

  return (
    <div className="fixed bottom-6 right-6 z-40 flex items-end flex-col space-y-2">
      {/* Concierge Tooltip Banner */}
      {showTooltip && (
        <div className="bg-white border border-[#E8E1D8] shadow-xl p-3 max-w-xs text-xs text-[#24211F] rounded-lg animate-in fade-in slide-in-from-bottom-2 duration-300 relative">
          <button
            onClick={() => setShowTooltip(false)}
            className="absolute top-1.5 right-1.5 text-[#77716A] hover:text-[#24211F]"
            aria-label="Close tooltip"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          <div className="font-semibold font-serif text-sm text-[#24211F] mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Nafasat VIP Concierge
          </div>
          <p className="text-[11px] text-[#77716A] leading-tight">
            Need sizing advice or custom bridal bridal jewelry consultation? Chat with us live!
          </p>
        </div>
      )}

      {/* Floating Action Button */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noreferrer"
        className="group flex items-center gap-2.5 px-4 py-3 bg-[#25D366] text-white shadow-2xl hover:bg-[#20bd59] hover:scale-105 transition-all duration-200 rounded-full"
        title="Chat with Nafasat on WhatsApp"
        aria-label="Chat on WhatsApp"
      >
        <MessageCircle className="w-6 h-6 fill-white" />
        <span className="text-xs uppercase tracking-wider font-semibold pr-1 hidden sm:inline">
          WhatsApp Concierge
        </span>
      </a>
    </div>
  );
};
