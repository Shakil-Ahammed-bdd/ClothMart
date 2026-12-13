// frontend/src/context/WishlistContext.jsx
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext.jsx';
import * as storefrontService from '../services/storefrontService.js';

const WishlistContext = createContext(null);
const GUEST_WISHLIST_KEY = 'clothmart_wishlist_ids';

export function WishlistProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [guestIds, setGuestIds] = useState(() => {
    try {
      const saved = localStorage.getItem(GUEST_WISHLIST_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(guestIds));
    } catch {
      // ignore
    }
  }, [guestIds]);

  const refreshWishlist = useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      return;
    }
    try {
      setLoading(true);
      const res = await storefrontService.getWishlist();
      setItems(res.data?.items || []);
    } catch {
      // ignore background error
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      const savedIds = (() => {
        try {
          return JSON.parse(localStorage.getItem(GUEST_WISHLIST_KEY) || '[]');
        } catch {
          return [];
        }
      })();
      if (savedIds.length > 0) {
        storefrontService
          .mergeWishlist(savedIds)
          .then((res) => {
            setItems(res.data?.items || []);
            setGuestIds([]);
          })
          .catch(() => refreshWishlist());
      } else {
        refreshWishlist();
      }
    } else {
      setItems([]);
    }
  }, [isAuthenticated, refreshWishlist]);

  const isWishlisted = useCallback(
    (productId) => {
      const pid = Number(productId);
      if (isAuthenticated) return items.some((i) => i.id === pid);
      return guestIds.includes(pid);
    },
    [isAuthenticated, items, guestIds]
  );

  const toggleWishlist = async (productId) => {
    const pid = Number(productId);
    if (!isAuthenticated) {
      setGuestIds((prev) => (prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]));
      return;
    }
    if (items.some((i) => i.id === pid)) {
      setItems((prev) => prev.filter((i) => i.id !== pid));
      await storefrontService.removeWishlistItem(pid);
    } else {
      await storefrontService.addWishlistItem(pid);
      await refreshWishlist();
    }
  };

  const count = isAuthenticated ? items.length : guestIds.length;

  return (
    <WishlistContext.Provider
      value={{
        items,
        guestIds,
        count,
        loading,
        isWishlisted,
        toggleWishlist,
        refreshWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider');
  return ctx;
}
