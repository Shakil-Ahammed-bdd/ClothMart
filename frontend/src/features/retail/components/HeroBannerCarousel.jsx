// frontend/src/features/retail/components/HeroBannerCarousel.jsx
// Dynamic Admin-controlled Homepage Hero Banner Carousel (Retail & Wholesale).
// Rotates active uploaded banners every 3 seconds (3000ms) with pause-on-hover,
// manual arrows & pagination dots, and 100% uncropped responsive image visibility (object-contain).

import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';

export default function HeroBannerCarousel({
  banners = [],
  storeCfg = {},
  hasSaleProducts = false,
  onExploreSale,
  onShopAll,
  fallback = null,
  portal = 'RETAIL',
}) {
  const navigate = useNavigate();
  const activeBanners = (banners || []).filter((b) => b && b.isActive !== false && b.imageUrl);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = activeBanners.length;

  useEffect(() => {
    if (currentIndex >= count && count > 0) {
      setCurrentIndex(0);
    }
  }, [count, currentIndex]);

  // Single autoplay interval: 3000ms (3 seconds), resets on manual navigation via currentIndex dep
  useEffect(() => {
    if (count <= 1 || paused) return undefined;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % count);
    }, 3000);
    return () => clearInterval(timer);
  }, [count, paused, currentIndex]);

  // Graceful fallback when no custom banners are uploaded/active
  if (count === 0) {
    if (fallback) return fallback;
    return (
      <section className="bg-gradient-to-r from-primary-700 via-primary-800 to-pink-900 text-white py-12 sm:py-16 px-4 shadow-sm">
        <div className="container-page text-center max-w-3xl">
          <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-semibold mb-4 text-amber-200">
            <Sparkles size={14} />{' '}
            {storeCfg?.heroBadge || 'New Season Collection • Retail & Wholesale'}
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-4 leading-tight">
            {storeCfg?.heroTitle ||
              'Elevate Your Wardrobe with Authentic Bangladeshi Apparel'}
          </h1>
          <p className="text-sm sm:text-base text-primary-100 font-normal leading-relaxed mb-7">
            {storeCfg?.heroSubtitle ||
              'Discover breathable everyday essentials, festive Panjabis, kids wear, and verified B2B wholesale lots delivered across Bangladesh.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onShopAll}
              className="px-6 py-3 rounded-xl bg-white text-primary-700 font-bold text-sm shadow-lg hover:bg-amber-50 transition"
            >
              Shop All Products
            </button>
            {hasSaleProducts && (
              <button
                type="button"
                onClick={onExploreSale}
                className="px-6 py-3 rounded-xl bg-amber-400 text-gray-900 font-bold text-sm shadow-lg hover:bg-amber-300 transition"
              >
                Explore Sale &amp; Offers
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const goPrev = () => setCurrentIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setCurrentIndex((prev) => (prev + 1) % count);

  return (
    <section
      aria-label="Homepage banner carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative w-full overflow-hidden bg-gradient-to-r from-gray-900 via-primary-950 to-gray-900 shadow-sm"
    >
      {/* CSS Grid stack lets container height follow natural uncropped image dimensions on all screens */}
      <div className="grid w-full">
        {activeBanners.map((banner, idx) => {
          const isCurrent = idx === currentIndex;
          const hasCopy = Boolean(banner.title || banner.subtitle || banner.buttonText);
          const defaultDest = portal === 'WHOLESALE' ? '/wholesale/shop' : '/shop';
          const rawLink = banner.buttonLink?.trim();
          const isCrossPortal =
            (portal === 'RETAIL' && /^\/(shop\/)?wholesale(\/|$)/i.test(rawLink || '')) ||
            (portal === 'WHOLESALE' && /^\/shop(\/|$|\?)/i.test(rawLink || ''));
          const destLink = rawLink && !isCrossPortal ? rawLink : defaultDest;
          const isExternal = /^https?:\/\//i.test(destLink);
          const handleSlideActivate = () => {
            if (isExternal) {
              window.open(destLink, '_blank', 'noopener,noreferrer');
            } else {
              navigate(destLink);
            }
          };

          return (
            <div
              key={banner.id || idx}
              role="link"
              tabIndex={isCurrent ? 0 : -1}
              aria-label={banner.title ? `${banner.title} — View products` : `View ${portal === 'WHOLESALE' ? 'Wholesale' : 'Retail'} Shop All`}
              aria-hidden={!isCurrent}
              onClick={handleSlideActivate}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSlideActivate();
                }
              }}
              className={`col-start-1 row-start-1 relative w-full cursor-pointer transition-opacity duration-500 ease-in-out ${
                isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            >
              <img
                src={banner.imageUrl}
                alt={banner.title || `ClothMart promotional banner ${idx + 1}`}
                className="w-full h-auto max-h-[580px] object-contain mx-auto block"
              />

              {hasCopy && (
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-black/15 flex items-center justify-center px-6 py-4 text-center">
                  <div className="max-w-3xl text-white">
                    {banner.title && (
                      <h1 className="text-xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight drop-shadow">
                        {banner.title}
                      </h1>
                    )}
                    {banner.subtitle && (
                      <p className="mt-2 text-xs sm:text-base text-white/90 max-w-2xl mx-auto leading-relaxed drop-shadow-sm line-clamp-2 sm:line-clamp-none">
                        {banner.subtitle}
                      </p>
                    )}
                    {banner.buttonText && (
                      <div className="mt-3 sm:mt-5">
                        {isExternal ? (
                          <a
                            href={destLink}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-block px-4 py-2 sm:px-6 sm:py-3 rounded-xl bg-white text-primary-700 font-bold text-xs sm:text-sm shadow-lg hover:bg-amber-50 transition"
                          >
                            {banner.buttonText}
                          </a>
                        ) : (
                          <Link
                            to={destLink}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-block px-4 py-2 sm:px-6 sm:py-3 rounded-xl bg-white text-primary-700 font-bold text-xs sm:text-sm shadow-lg hover:bg-amber-50 transition"
                          >
                            {banner.buttonText}
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Previous / Next Navigation Arrows (only when > 1 active banner) */}
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Previous banner"
            className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/85 hover:bg-white text-gray-900 shadow-md flex items-center justify-center transition"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Next banner"
            className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/85 hover:bg-white text-gray-900 shadow-md flex items-center justify-center transition"
          >
            <ChevronRight size={18} />
          </button>

          {/* Pagination Dots */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
            {activeBanners.map((b, idx) => (
              <button
                key={b.id || idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentIndex(idx);
                }}
                aria-label={`Go to banner ${idx + 1}`}
                aria-current={idx === currentIndex ? 'true' : 'false'}
                className={`h-2 sm:h-2.5 rounded-full transition-all ${
                  idx === currentIndex
                    ? 'w-6 sm:w-7 bg-white shadow'
                    : 'w-2 sm:w-2.5 bg-white/55 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
