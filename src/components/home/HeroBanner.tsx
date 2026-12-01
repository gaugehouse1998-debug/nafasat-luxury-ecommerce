import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { Banner } from '../../types';

interface HeroBannerProps {
  banners: Banner[];
  onShopNow: () => void;
  onExplore: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({ banners, onShopNow, onExplore }) => {
  const activeBanners = banners.filter((b) => b.isActive);
  const [currentIdx, setCurrentIdx] = useState(0);

  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % activeBanners.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [activeBanners.length]);

  if (activeBanners.length === 0) return null;

  const currentBanner = activeBanners[currentIdx] || activeBanners[0];

  const prevSlide = () => {
    setCurrentIdx((prev) => (prev - 1 + activeBanners.length) % activeBanners.length);
  };

  const nextSlide = () => {
    setCurrentIdx((prev) => (prev + 1) % activeBanners.length);
  };

  return (
    <div className="relative w-full h-[75vh] min-h-[500px] max-h-[750px] overflow-hidden bg-[#24211F]">
      {/* Background Slides */}
      {activeBanners.map((banner, idx) => (
        <div
          key={banner.id}
          className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
            idx === currentIdx ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
          }`}
        >
          <img
            src={banner.imageUrl}
            alt={banner.title}
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.style.opacity = '0';
            }}
            className="w-full h-full object-cover object-center scale-105 transition-transform duration-10000 ease-out"
          />
          {/* Editorial dark gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
        </div>
      ))}

      {/* Hero Content Overlay */}
      <div className="relative z-20 max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
        <div className="max-w-2xl text-[#FAF8F3] space-y-4 sm:space-y-6">
          {currentBanner.badge && (
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md border border-[#C5A46D]/60 text-[#C5A46D] text-[11px] uppercase tracking-[0.25em] font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{currentBanner.badge}</span>
            </div>
          )}

          <h2 className="font-serif text-3xl sm:text-5xl md:text-6xl font-medium tracking-tight leading-[1.15] text-white">
            {currentBanner.title || 'Elegance in Every Detail'}
          </h2>

          <p className="text-sm sm:text-base text-[#E8E1D8] font-light leading-relaxed max-w-xl">
            {currentBanner.subtitle || 'Discover Beauty. Express Your Style. Curated luxury fine jewellery, pure botanical skincare, and bespoke Pakistani pret.'}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              onClick={onShopNow}
              className="px-8 py-3.5 bg-[#FAF8F3] text-[#24211F] text-xs uppercase tracking-[0.25em] font-semibold hover:bg-[#C5A46D] hover:text-white transition shadow-lg"
            >
              {currentBanner.buttonText || 'Shop Now'}
            </button>

            <button
              onClick={onExplore}
              className="px-8 py-3.5 bg-transparent border border-white/60 text-white text-xs uppercase tracking-[0.25em] font-medium hover:border-[#C5A46D] hover:text-[#C5A46D] transition"
            >
              Explore Collection
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Arrows */}
      {activeBanners.length > 1 && (
        <>
          <button
            onClick={prevSlide}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-30 p-2.5 rounded-full bg-black/30 hover:bg-[#C5A46D] text-white backdrop-blur-sm transition"
            aria-label="Previous Slide"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={nextSlide}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-30 p-2.5 rounded-full bg-black/30 hover:bg-[#C5A46D] text-white backdrop-blur-sm transition"
            aria-label="Next Slide"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Dots Indicator */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex space-x-2">
            {activeBanners.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentIdx(idx)}
                className={`h-1.5 transition-all duration-300 ${
                  idx === currentIdx ? 'w-8 bg-[#C5A46D]' : 'w-2 bg-white/40'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};
