// frontend/src/features/products/components/ProductImageLightbox.jsx
// Shared viewport-safe Product Image Gallery & Zoom Lightbox for Retail and Wholesale pages.
// Features: Previous/Next navigation, wrap-around, image counter, bottom thumbnail strip,
// keyboard shortcuts (ArrowLeft/ArrowRight/Escape), mobile swipe gestures, and body scroll lock.

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../../../utils/productImage.js';

export default function ProductImageLightbox({
  isOpen,
  onClose,
  images = [],
  activeIndex = 0,
  onSelectIndex,
  title = 'Product Image',
}) {
  const touchStartXRef = useRef(null);
  const count = images.length;
  const safeIndex = count > 0 ? Math.min(Math.max(activeIndex, 0), count - 1) : 0;
  const currentUrl = images[safeIndex]?.url || PRODUCT_IMAGE_PLACEHOLDER;

  const goPrev = () => {
    if (count <= 1) return;
    onSelectIndex((safeIndex - 1 + count) % count);
  };

  const goNext = () => {
    if (count <= 1) return;
    onSelectIndex((safeIndex + 1) % count);
  };

  // Lock background scroll & handle keyboard navigation while lightbox is open
  useEffect(() => {
    if (!isOpen) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft' && count > 1) {
        e.preventDefault();
        onSelectIndex((prev) => (typeof prev === 'number' ? (prev - 1 + count) % count : (safeIndex - 1 + count) % count));
      } else if (e.key === 'ArrowRight' && count > 1) {
        e.preventDefault();
        onSelectIndex((prev) => (typeof prev === 'number' ? (prev + 1) % count : (safeIndex + 1) % count));
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, count, safeIndex, onClose, onSelectIndex]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (count <= 1 || touchStartXRef.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} image gallery`}
      className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm flex flex-col justify-between overflow-hidden cm-page-enter"
      style={{
        height: '100dvh',
        width: '100vw',
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
      }}
      onClick={onClose}
    >
      {/* Top Bar: Title, Counter, Close */}
      <div
        className="flex items-center justify-between gap-3 px-2 sm:px-4 pb-2.5 shrink-0 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex items-center gap-2.5">
          <h2 className="text-sm sm:text-base font-semibold truncate">{title}</h2>
          {count > 0 && (
            <span className="text-xs font-bold bg-white/15 px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
              {safeIndex + 1} / {count}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close image preview"
          className="p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition shrink-0 focus:outline-none focus:ring-2 focus:ring-white/60"
        >
          <X size={20} />
        </button>
      </div>

      {/* Main Centered Image Stage (guaranteed to fit viewport height with min-h-0) */}
      <div
        className="relative flex-1 min-h-0 w-full flex items-center justify-center px-1 sm:px-14 overflow-hidden select-none"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <img
          src={currentUrl}
          onError={(e) => {
            e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER;
          }}
          alt={`${title} — image ${safeIndex + 1} of ${Math.max(1, count)}`}
          className="max-w-full max-h-full w-auto h-auto object-contain rounded-lg block"
        />

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/90 hover:bg-white text-gray-900 shadow-lg flex items-center justify-center transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-white"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/90 hover:bg-white text-gray-900 shadow-lg flex items-center justify-center transition active:scale-95 focus:outline-none focus:ring-2 focus:ring-white"
            >
              <ChevronRight size={22} />
            </button>
          </>
        )}
      </div>

      {/* Bottom Thumbnail Strip (shown when multiple images exist) */}
      {count > 1 && (
        <div
          className="pt-3 px-2 shrink-0 flex justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2 overflow-x-auto max-w-full py-1 px-1">
            {images.map((img, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={img.id || img.url || idx}
                  type="button"
                  onClick={() => onSelectIndex(idx)}
                  aria-label={`View image ${idx + 1}`}
                  aria-current={isActive ? 'true' : 'false'}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-lg overflow-hidden shrink-0 border-2 transition ${
                    isActive
                      ? 'border-white opacity-100 scale-105'
                      : 'border-transparent opacity-60 hover:opacity-90'
                  }`}
                >
                  <img
                    src={img.url || PRODUCT_IMAGE_PLACEHOLDER}
                    onError={(e) => {
                      e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER;
                    }}
                    alt={`${title} thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover block"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
