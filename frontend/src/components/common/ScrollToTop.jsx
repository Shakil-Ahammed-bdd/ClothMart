// frontend/src/components/common/ScrollToTop.jsx
// Global route-change scroll reset for React Router DOM v7.
// Resets window and nested scrollable <main> containers to (0, 0) on every new page pathname
// before paint, without resetting scroll on same-page query/filter/tab changes.

import { useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

export default function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    // Allow browser Back/Forward history navigation to restore scroll naturally
    if (navigationType === 'POP') return;
    // Allow explicit hash anchor links (e.g. #customer-reviews) to jump to their target
    if (hash) return;

    try {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch {
      window.scrollTo(0, 0);
    }

    // Also reset nested scroll containers (e.g. AdminLayout <main className="... overflow-y-auto">)
    const mainEl = document.querySelector('main');
    if (mainEl && mainEl.scrollTop > 0) {
      mainEl.scrollTop = 0;
    }
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }, [pathname, hash, navigationType]);

  return null;
}
