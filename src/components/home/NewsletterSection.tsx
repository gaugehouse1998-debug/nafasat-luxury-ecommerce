import React, { useState } from 'react';
import { Mail, CheckCircle2, Sparkles } from 'lucide-react';
import { subscribeNewsletter } from '../../services/storeService';
import { isPreviewHost } from '../../utils/diagnostics';

export const NewsletterSection: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (isPreviewHost()) {
      setErrorMessage(
        'Newsletter sign-ups are disabled on the GitHub Pages visual preview.'
      );
      return;
    }

    setIsSubmitting(true);
    const ok = await subscribeNewsletter(email);
    setIsSubmitting(false);
    if (ok) {
      setIsSuccess(true);
      setEmail('');
    } else {
      setErrorMessage('Unable to register your subscription right now. Please try again.');
    }
  };

  return (
    <section className="py-20 bg-[#F3EEE7] border-y border-[#E8E1D8]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="inline-flex items-center gap-2 text-[#C5A46D] text-xs uppercase tracking-[0.3em] font-semibold mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Private Salon Privileges</span>
        </div>

        <h2 className="font-serif text-3xl sm:text-4xl text-[#24211F] font-normal tracking-wide">
          A Little Luxury in Your Inbox
        </h2>

        <p className="text-xs sm:text-sm text-[#77716A] max-w-lg mx-auto mt-3 leading-relaxed">
          Register for early notices on festive capsule releases, limited-edition Mughal polki jewellery drops, and seasonal atelier announcements.
        </p>

        {isSuccess ? (
          <div className="mt-8 p-4 bg-white border border-[#C5A46D]/60 max-w-md mx-auto flex items-center justify-center gap-3 text-xs text-emerald-800 font-medium animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 text-[#C5A46D] shrink-0" />
            <span>Thank you for joining the Nafasat Inner Circle list.</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 max-w-md mx-auto space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-[#77716A] absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  aria-label="Newsletter email address"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 text-xs bg-white border border-[#E8E1D8] focus:outline-none focus:border-[#C5A46D]"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-3 bg-[#24211F] text-[#FAF8F3] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#C5A46D] transition disabled:opacity-50"
              >
                {isSubmitting ? 'Saving...' : 'Subscribe'}
              </button>
            </div>
            {errorMessage && (
              <p className="text-xs text-rose-700 font-medium">{errorMessage}</p>
            )}
          </form>
        )}

        <div className="mt-4 text-[11px] text-[#A49F98]">
          We respect your privacy. Zero spam. Unsubscribe at any time.
        </div>
      </div>
    </section>
  );
};
