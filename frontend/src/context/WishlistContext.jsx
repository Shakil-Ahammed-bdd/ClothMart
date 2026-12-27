// frontend/src/context/WishlistContext.jsx
import { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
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
  const [wishlistError, setWishlistError] = useState('');

  // Keep latest items & in-flight guard in refs so rapid clicks never duplicate requests
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  const inFlightRef = useRef(new Set());

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(guestIds));
    } catch {
      // ignore
    }
  }, [guestIds]);

  const clearWishlistError = useCallback(() => setWishlistError(''), []);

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
      setWishlistError('');
    }
  }, [isAuthenticated, refreshWishlist]);

  // Fast O(1) lookup set instead of O(n) .some() on every product card render
  const wishlistedIdSet = useMemo(() => {
    if (isAuthenticated) return new Set(items.map((i) => Number(i.id)));
    return new Set(guestIds.map((id) => Number(id)));
  }, [isAuthenticated, items, guestIds]);

  const isWishlisted = useCallback(
    (productId) => wishlistedIdSet.has(Number(productId)),
    [wishlistedIdSet]
  );

  const toggleWishlist = useCallback(
    async (productId, productSnapshot = null) => {
      const pid = Number(productId);
      if (!Number.isFinite(pid) || pid <= 0) return;

      if (!isAuthenticated) {
        setGuestIds((prev) =>
          prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
        );
        return;
      }

      // Guard against duplicate requests from rapid repeated clicks
      if (inFlightRef.current.has(pid)) return;
      inFlightRef.current.add(pid);
      setWishlistError('');

      const previousItems = itemsRef.current;
      const wasWishlisted = previousItems.some((i) => Number(i.id) === pid);

      if (wasWishlisted) {
        // Optimistic remove (instant UI update)
        setItems((prev) => prev.filter((i) => Number(i.id) !== pid));
        try {
          await storefrontService.removeWishlistItem(pid);
        } catch (err) {
          // Roll back on failure
          setItems(previousItems);
          setWishlistError(err.response?.data?.message || 'Could not remove item from wishlist. Please try again.');
        } finally {
          inFlightRef.current.delete(pid);
        }
      } else {
        // Optimistic add (instant UI update — zero wait for backend)
        const optimisticItem = productSnapshot && Number(productSnapshot.id) === pid
          ? { ...productSnapshot, addedAt: new Date().toISOString() }
          : { id: pid, addedAt: new Date().toISOString(), _optimistic: true };
        setItems((prev) => (prev.some((i) => Number(i.id) === pid) ? prev : [optimisticItem, ...prev]));

        try {
          const res = await storefrontService.addWishlistItem(pid);
          const serverItem = res.data?.item;
          if (serverItem && serverItem.id) {
            setItems((prev) =>
              prev.map((i) => (Number(i.id) === pid ? serverItem : i))
            );
          }
        } catch (err) {
          // Roll back on failure
          setItems(previousItems);
          setWishlistError(err.response?.data?.message || 'Could not add item to wishlist. Please try again.');
        } finally {
          inFlightRef.current.delete(pid);
        }
      }
    },
    [isAuthenticated]
  );

  const count = isAuthenticated ? items.length : guestIds.length;

  const value = useMemo(
    () => ({
      items,
      guestIds,
      count,
      loading,
      wishlistError,
      clearWishlistError,
      isWishlisted,
      toggleWishlist,
      refreshWishlist,
    }),
    [items, guestIds, count, loading, wishlistError, clearWishlistError, isWishlisted, toggleWishlist, refreshWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider');
  return ctx;
}
