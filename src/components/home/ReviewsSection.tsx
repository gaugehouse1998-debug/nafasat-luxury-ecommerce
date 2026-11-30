import React from 'react';
import { Star, Quote } from 'lucide-react';
import { Review } from '../../types';

interface ReviewsSectionProps {
  reviews: Review[];
}

export const ReviewsSection: React.FC<ReviewsSectionProps> = ({ reviews }) => {
  const displayReviews = reviews
    .filter((r) => r.status === 'approved' || (!r.status && r.isApproved))
    .slice(0, 3);

  return (
    <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <span className="text-[11px] uppercase tracking-[0.3em] font-semibold text-[#C5A46D] block mb-2">
          Patron Experiences
        </span>
        <h2 className="font-serif text-3xl sm:text-4xl text-[#24211F] font-normal tracking-wide">
          Words of Appreciation
        </h2>
        <div className="w-12 h-[1px] bg-[#C5A46D] mx-auto mt-4" />
      </div>

      {displayReviews.length === 0 ? (
        <div className="text-center py-12 bg-white border border-[#E8E1D8] max-w-2xl mx-auto px-6">
          <p className="font-serif text-lg text-[#24211F]">
            No approved patron reviews published yet
          </p>
          <p className="text-xs text-[#77716A] mt-1">
            Signed-in patrons can share a review from any product page for moderator approval.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {displayReviews.map((rev) => (
            <div
              key={rev.id}
              className="p-8 bg-white border border-[#E8E1D8] shadow-sm flex flex-col justify-between relative group hover:border-[#C5A46D]/60 hover:shadow-md transition duration-300"
            >
              <Quote className="w-8 h-8 text-[#C5A46D]/20 absolute top-6 right-6" />

              <div>
                <div className="flex text-[#C5A46D] mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < rev.rating ? 'fill-[#C5A46D]' : 'text-stone-300'
                      }`}
                    />
                  ))}
                </div>

                <p className="text-xs sm:text-sm text-[#77716A] leading-relaxed italic mb-6">
                  "{rev.comment}"
                </p>
              </div>

              <div className="pt-4 border-t border-[#FAF8F3]">
                <h4 className="font-serif text-sm font-semibold text-[#24211F]">
                  {rev.userName}
                </h4>
                <p className="text-[11px] text-[#C5A46D] mt-0.5 font-medium line-clamp-1">
                  Ref: {rev.productName}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
