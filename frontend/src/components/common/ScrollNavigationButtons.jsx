// frontend/src/components/common/ScrollNavigationButtons.jsx
// Global floating Scroll to Top / Scroll to Bottom buttons stacked above the Live Chat launcher.
// Uses window/document scrolling with ResizeObserver for dynamic content height updates
// and respects prefers-reduced-motion.

import { useState, useEffect, useCallback } from 'react';
import { ArrowUp, ArrowDown } from 'lucide-react';

const EDGE_THRESHOLD = 120;
const MIN_SCROLLABLE_DELTA = 40;

function getScrollBehavior() {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return 'auto';
  }
  return 'smooth';
}

export default function ScrollNavigationButtons() {
  const [scrollState, setScrollState] = useState({
    canScroll: false,
    showTop: false,
    showBottom: false,
  });

  const updateScrollState = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    const docHeight = Math.max(
      document.documentElement.scrollHeight || 0,
      document.body?.scrollHeight || 0
    );
    const maxScroll = Math.max(0, docHeight - viewportHeight);
    const canScroll = maxScroll > MIN_SCROLLABLE_DELTA;

    const next = {
      canScroll,
      showTop: canScroll && scrollTop > EDGE_THRESHOLD,
      showBottom: canScroll && scrollTop < maxScroll - EDGE_THRESHOLD,
    };

    setScrollState((prev) =>
      prev.canScroll === next.canScroll &&
      prev.showTop === next.showTop &&
      prev.showBottom === next.showBottom
        ? prev
        : next
    );
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    let rafId = null;
    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updateScrollState();
      });
    };

    // Initial check
    updateScrollState();

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    let observer = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      observer = new ResizeObserver(scheduleUpdate);
      observer.observe(document.body);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      observer?.disconnect();
    };
  }, [updateScrollState]);

  const handleScrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: getScrollBehavior(),
    });
  };

  const handleScrollToBottom = () => {
    const docHeight = Math.max(
      document.documentElement.scrollHeight || 0,
      document.body?.scrollHeight || 0
    );
    window.scrollTo({
      top: docHeight,
      behavior: getScrollBehavior(),
    });
  };

  if (!scrollState.canScroll || (!scrollState.showTop && !scrollState.showBottom)) {
    return null;
  }

  return (
    <div className="flex flex-col items-center gap-2">
      {scrollState.showTop && (
        <button
          type="button"
          onClick={handleScrollToTop}
          aria-label="Scroll to Top"
          title="Scroll to Top"
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-rose-50 text-rose-600 hover:text-rose-700 border border-amber-300/80 shadow-[0_6px_18px_-4px_rgba(190,24,93,0.28)] hover:shadow-[0_8px_22px_-4px_rgba(190,24,93,0.4)] flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 active:scale-95 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-1 backdrop-blur-sm"
        >
          <ArrowUp size={18} strokeWidth={2.4} />
        </button>
      )}
      {scrollState.showBottom && (
        <button
          type="button"
          onClick={handleScrollToBottom}
          aria-label="Scroll to Bottom"
          title="Scroll to Bottom"
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-rose-50 text-rose-600 hover:text-rose-700 border border-amber-300/80 shadow-[0_6px_18px_-4px_rgba(190,24,93,0.28)] hover:shadow-[0_8px_22px_-4px_rgba(190,24,93,0.4)] flex items-center justify-center transition-all duration-200 hover:translate-y-0.5 active:scale-95 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-1 backdrop-blur-sm"
        >
          <ArrowDown size={18} strokeWidth={2.4} />
        </button>
      )}
    </div>
  );
}
