// frontend/src/features/retail/components/HeroBannerCarousel.jsx
// Dynamic Admin-controlled Homepage Hero Banner Carousel (Retail & Wholesale).
// Balanced horizontal padding, rounded bottom corners, no side arrows,
// 3-second autoplay, and layered rolling image-over-image transition.

import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { optimizeImageUrl } from '../../../utils/productImage.js';

export default function HeroBannerCarousel({
  banners = [],
  fallback = null,
  portal = 'RETAIL',
}) {
  const navigate = useNavigate();
  const activeBanners = (banners || []).filter((b) => b && b.isActive !== false && b.imageUrl);
  const count = activeBanners.length;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(null);
  const [transitionKey, setTransitionKey] = useState(0);
  const [paused, setPaused] = useState(false);

  const goToSlide = useCallback(
    (nextIdx) => {
      if (count <= 1) return;
      setCurrentIndex((curr) => {
        const target = ((nextIdx % count) + count) % count;
        if (target === curr) return curr;
        setPrevIndex(curr);
        setTransitionKey((k) => k + 1);
        return target;
      });
    },
    [count]
  );

  // Clamp index if active banners shrink
  useEffect(() => {
    if (currentIndex >= count && count > 0) {
      setCurrentIndex(0);
      setPrevIndex(null);
    }
  }, [count, currentIndex]);

  // Single autoplay interval: 3000ms (3 seconds), loops cleanly and cleans up on unmount
  useEffect(() => {
    if (count <= 1 || paused) return undefined;
    const timer = setInterval(() => {
      goToSlide(currentIndex + 1);
    }, 3000);
    return () => clearInterval(timer);
  }, [count, paused, currentIndex, goToSlide]);

  // Clear outgoing layer after the 1500ms rolling animation completes
  useEffect(() => {
    if (prevIndex === null) return undefined;
    const doneTimer = setTimeout(() => setPrevIndex(null), 1550);
    return () => clearTimeout(doneTimer);
  }, [prevIndex, transitionKey]);

  // Render nothing (or an explicitly supplied fallback) when no active banners are loaded
  if (count === 0) {
    return fallback || null;
  }

  return (
    <section
      aria-label="Homepage banner carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="w-full bg-white m-0"
    >
      <div className="container-page pt-2 sm:pt-3">
        <div className="relative w-full overflow-hidden rounded-xl sm:rounded-2xl bg-white">
        {/* Layered slide stage: outgoing slide stays pinned underneath while incoming slide rolls over it */}
        <div className="relative w-full overflow-hidden">
          {activeBanners.map((banner, idx) => {
            const isCurrent = idx === currentIndex;
            const isOutgoing = idx === prevIndex && prevIndex !== currentIndex;
            if (!isCurrent && !isOutgoing) return null;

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
                key={isCurrent ? `curr-${banner.id || idx}-${transitionKey}` : `out-${banner.id || idx}`}
                role="link"
                tabIndex={isCurrent ? 0 : -1}
                aria-label={
                  banner.title
                    ? `${banner.title} — View products`
                    : `View ${portal === 'WHOLESALE' ? 'Wholesale' : 'Retail'} Shop All`
                }
                aria-hidden={!isCurrent}
                onClick={handleSlideActivate}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSlideActivate();
                  }
                }}
                className={
                  isCurrent
                    ? `relative w-full cursor-pointer z-20 ${transitionKey > 0 ? 'cm-banner-roll-in' : ''}`
                    : 'absolute inset-0 w-full h-full z-10 pointer-events-none'
                }
              >
                <img
                  src={optimizeImageUrl(banner.imageUrl, 1400)}
                  alt={banner.title || `ClothMart promotional banner ${idx + 1}`}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  decoding={idx === 0 ? 'sync' : 'async'}
                  fetchPriority={idx === 0 ? 'high' : 'auto'}
                  className="w-full h-auto max-h-[80vh] object-cover object-center block"
                />

                {hasCopy && (
                  <div className="absolute inset-0 flex items-center justify-center px-4 sm:px-6 py-3 text-center pointer-events-none">
                    <div className="max-w-3xl text-white pointer-events-auto">
                      {banner.title && (
                        <h2 className="text-base sm:text-3xl lg:text-5xl font-black tracking-tight leading-tight">
                          {banner.title}
                        </h2>
                      )}
                      {banner.subtitle && (
                        <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-base text-white/95 max-w-2xl mx-auto leading-relaxed line-clamp-2 sm:line-clamp-none">
                          {banner.subtitle}
                        </p>
                      )}
                      {banner.buttonText && (
                        <div className="mt-2 sm:mt-5">
                          {isExternal ? (
                            <a
                              href={destLink}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-block px-3.5 py-1.5 sm:px-6 sm:py-3 rounded-xl bg-white text-primary-700 font-bold text-[11px] sm:text-sm hover:bg-amber-50 transition"
                            >
                              {banner.buttonText}
                            </a>
                          ) : (
                            <Link
                              to={destLink}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-block px-3.5 py-1.5 sm:px-6 sm:py-3 rounded-xl bg-white text-primary-700 font-bold text-[11px] sm:text-sm hover:bg-amber-50 transition"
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

        {/* Pagination Dots (only when > 1 active banner) */}
        {count > 1 && (
          <div className="absolute bottom-2.5 sm:bottom-3.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2">
            {activeBanners.map((b, idx) => (
              <button
                key={b.id || idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goToSlide(idx);
                }}
                aria-label={`Go to banner ${idx + 1}`}
                aria-current={idx === currentIndex ? 'true' : 'false'}
                className={`h-2 sm:h-2.5 rounded-full transition-all ${
                  idx === currentIndex
                    ? 'w-6 sm:w-7 bg-white'
                    : 'w-2 sm:w-2.5 bg-white/55 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        )}
        </div>
      </div>
    </section>
  );
}
