// frontend/src/context/CartContext.jsx
// Complete shopping cart state for ClothMart with strict user-specific isolation.
// - Scopes Retail & Wholesale carts strictly to the active authenticated user (or guest session).
// - Clears active cart state, removes scoped cache, and rotates guest session key on logout/401.
// - Guards background reservation syncs against stale cross-account race conditions.
// - Removes only successfully purchased variantIds after confirmed checkout.

import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import * as reservationService from '../services/reservationService.js';

const CartContext = createContext(null);

const LEGACY_RETAIL_KEY = 'clothmart_cart';
const LEGACY_WHOLESALE_KEY = 'clothmart_wholesale_cart';

function getActiveOwnerScope() {
  try {
    const token = localStorage.getItem('clothmart_token');
    const rawUser = localStorage.getItem('clothmart_user');
    if (token && rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) return `user:${parsed.id}`;
    }
  } catch {
    // ignore malformed storage
  }
  return `guest:${reservationService.getOrCreateCartSessionKey()}`;
}

function getScopedKeys(scope) {
  return {
    retail: `clothmart_cart_${scope}`,
    wholesale: `clothmart_wholesale_cart_${scope}`,
  };
}

function readScopedCart(storageKey) {
  try {
    const saved = localStorage.getItem(storageKey);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function clearLegacyUnscopedCarts() {
  try {
    localStorage.removeItem(LEGACY_RETAIL_KEY);
    localStorage.removeItem(LEGACY_WHOLESALE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function CartProvider({ children }) {
  // Always discard legacy unscoped shared cart keys immediately
  clearLegacyUnscopedCarts();

  const [ownerScope, setOwnerScope] = useState(() => getActiveOwnerScope());
  const syncGenRef = useRef(0);

  const [retailItems, setRetailItems] = useState(() => {
    const keys = getScopedKeys(getActiveOwnerScope());
    return readScopedCart(keys.retail);
  });

  const [wholesaleItems, setWholesaleItems] = useState(() => {
    const keys = getScopedKeys(getActiveOwnerScope());
    return readScopedCart(keys.wholesale);
  });

  const [reservationExpiresAt, setReservationExpiresAt] = useState(null);
  const [reservationExpired, setReservationExpired] = useState(false);

  const syncReservationsFromServer = useCallback(async (expectedGen = syncGenRef.current) => {
    try {
      const res = await reservationService.getReservations();
      // Discard stale responses if auth state changed while request was in-flight
      if (expectedGen !== syncGenRef.current) return;
      const active = res.data?.active || [];
      setReservationExpired(Boolean(res.data?.hasExpired));
      setReservationExpiresAt(active.length > 0 ? active[0].expiresAt : null);
    } catch {
      // Ignore background sync failure
    }
  }, []);

  useEffect(() => {
    const gen = ++syncGenRef.current;
    syncReservationsFromServer(gen);

    const handleUserLogin = async () => {
      // Increment generation to discard any pending request from the previous user/guest
      const nextGen = ++syncGenRef.current;
      clearLegacyUnscopedCarts();

      const newScope = getActiveOwnerScope();
      const newKeys = getScopedKeys(newScope);

      // Immediately replace in-memory cart with the newly authenticated user's own scoped cart
      setOwnerScope(newScope);
      setRetailItems(readScopedCart(newKeys.retail));
      setWholesaleItems(readScopedCart(newKeys.wholesale));
      setReservationExpiresAt(null);
      setReservationExpired(false);

      // Only merge guest reservations if a real guest session existed for this user
      try {
        await reservationService.mergeGuestReservations();
      } catch {
        // Ignore merge errors
      }
      if (nextGen !== syncGenRef.current) return;
      await syncReservationsFromServer(nextGen);
    };

    const handleUserLogout = (event) => {
      // Discard any in-flight responses immediately
      syncGenRef.current += 1;
      const prevUserId = event?.detail?.prevUserId;

      // Release in-memory state immediately so guests & next users see an empty cart
      setRetailItems([]);
      setWholesaleItems([]);
      setReservationExpiresAt(null);
      setReservationExpired(false);

      // Clear legacy & previous user's scoped cache keys
      clearLegacyUnscopedCarts();
      try {
        if (prevUserId) {
          const prevKeys = getScopedKeys(`user:${prevUserId}`);
          localStorage.removeItem(prevKeys.retail);
          localStorage.removeItem(prevKeys.wholesale);
        }
        // Clear any current scoped keys
        const curScope = getActiveOwnerScope();
        const curKeys = getScopedKeys(curScope);
        localStorage.removeItem(curKeys.retail);
        localStorage.removeItem(curKeys.wholesale);
        sessionStorage.removeItem('clothmart_buy_now');
      } catch {
        // ignore storage errors
      }

      // Rotate guest cart session key so the next visitor starts completely fresh
      const freshGuestKey = reservationService.rotateCartSessionKey();
      setOwnerScope(`guest:${freshGuestKey}`);
    };

    window.addEventListener('clothmart:user-logged-in', handleUserLogin);
    window.addEventListener('clothmart:user-logged-out', handleUserLogout);
    return () => {
      window.removeEventListener('clothmart:user-logged-in', handleUserLogin);
      window.removeEventListener('clothmart:user-logged-out', handleUserLogout);
    };
  }, [syncReservationsFromServer]);

  // Persist Retail Cart strictly under the current owner scope
  useEffect(() => {
    try {
      const { retail } = getScopedKeys(ownerScope);
      if (retailItems.length === 0) {
        localStorage.removeItem(retail);
      } else {
        localStorage.setItem(retail, JSON.stringify(retailItems));
      }
    } catch (e) {
      console.warn('Could not persist retail cart to localStorage', e);
    }
  }, [retailItems, ownerScope]);

  // Persist Wholesale Cart strictly under the current owner scope
  useEffect(() => {
    try {
      const { wholesale } = getScopedKeys(ownerScope);
      if (wholesaleItems.length === 0) {
        localStorage.removeItem(wholesale);
      } else {
        localStorage.setItem(wholesale, JSON.stringify(wholesaleItems));
      }
    } catch (e) {
      console.warn('Could not persist wholesale cart to localStorage', e);
    }
  }, [wholesaleItems, ownerScope]);

  // ── Retail Cart Actions (With Authoritative Stock Reservations) ──
  const addRetailItems = async (itemsToAdd = []) => {
    if (!Array.isArray(itemsToAdd) || itemsToAdd.length === 0) return;
    const reqGen = syncGenRef.current;

    const res = await reservationService.reserveItems(
      itemsToAdd.map((i) => ({ variantId: i.variantId, quantity: parseInt(i.quantity, 10) || 1 })),
      'RETAIL',
      'add'
    );
    if (reqGen !== syncGenRef.current) return;

    if (res.data?.expiresAt) {
      setReservationExpiresAt(res.data.expiresAt);
      setReservationExpired(false);
    }

    setRetailItems((prev) => {
      const next = [...prev];
      for (const item of itemsToAdd) {
        const addQty = parseInt(item.quantity, 10) || 1;
        const availAfter = res.data?.availability?.[item.variantId]?.availableStock;
        const existingIndex = next.findIndex((i) => i.variantId === item.variantId);
        if (existingIndex > -1) {
          const existing = next[existingIndex];
          const nextQty = existing.quantity + addQty;
          next[existingIndex] = {
            ...existing,
            quantity: nextQty,
            stock: availAfter !== undefined ? availAfter + nextQty : existing.stock,
          };
        } else {
          next.push({
            ...item,
            orderType: 'RETAIL',
            quantity: addQty,
            stock: availAfter !== undefined ? availAfter + addQty : item.stock,
          });
        }
      }
      return next;
    });
    window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
  };

  const addRetailItem = async (item) => {
    await addRetailItems([item]);
  };

  const removeRetailItem = async (variantId) => {
    setRetailItems((prev) => prev.filter((i) => i.variantId !== variantId));
    try {
      await reservationService.releaseReservation(variantId);
      await syncReservationsFromServer();
      window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
    } catch {
      // Ignore release failure
    }
  };

  const updateRetailQty = async (variantId, requestedQty) => {
    const qty = parseInt(requestedQty, 10);
    if (qty <= 0) {
      await removeRetailItem(variantId);
      return;
    }
    const reqGen = syncGenRef.current;

    const res = await reservationService.updateReservationQty(variantId, qty, 'RETAIL');
    if (reqGen !== syncGenRef.current) return;

    if (res.data?.expiresAt) {
      setReservationExpiresAt(res.data.expiresAt);
      setReservationExpired(false);
    }
    const availAfter = res.data?.availability?.[variantId]?.availableStock;

    setRetailItems((prev) =>
      prev.map((item) => {
        if (item.variantId === variantId) {
          return {
            ...item,
            quantity: qty,
            ...(availAfter !== undefined ? { stock: availAfter + qty } : {}),
          };
        }
        return item;
      })
    );
    window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
  };

  const clearRetailCart = async (skipRelease = false) => {
    const toRelease = [...retailItems];
    setRetailItems([]);
    if (!skipRelease) {
      await Promise.allSettled(toRelease.map((i) => reservationService.releaseReservation(i.variantId)));
      window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
    }
    await syncReservationsFromServer();
  };

  // ── Wholesale Cart Actions (With MOQ & Authoritative Stock Reservations) ──
  const addWholesaleItems = async (itemsToAdd = []) => {
    if (!Array.isArray(itemsToAdd) || itemsToAdd.length === 0) return;
    const reqGen = syncGenRef.current;

    for (const item of itemsToAdd) {
      const moq = parseInt(item.moq, 10) || 1;
      const requestedQty = parseInt(item.quantity, 10) || moq;
      const existing = wholesaleItems.find((i) => i.variantId === item.variantId);
      if (!existing && requestedQty < moq) {
        throw new Error(`Cannot add below Minimum Order Quantity (MOQ) of ${moq} units.`);
      }
    }

    const res = await reservationService.reserveItems(
      itemsToAdd.map((i) => ({ variantId: i.variantId, quantity: parseInt(i.quantity, 10) || 1 })),
      'WHOLESALE',
      'add'
    );
    if (reqGen !== syncGenRef.current) return;

    if (res.data?.expiresAt) {
      setReservationExpiresAt(res.data.expiresAt);
      setReservationExpired(false);
    }

    setWholesaleItems((prev) => {
      const next = [...prev];
      for (const item of itemsToAdd) {
        const moq = parseInt(item.moq, 10) || 1;
        const requestedQty = parseInt(item.quantity, 10) || moq;
        const availAfter = res.data?.availability?.[item.variantId]?.availableStock;
        const existingIndex = next.findIndex((i) => i.variantId === item.variantId);
        if (existingIndex > -1) {
          const current = next[existingIndex];
          const nextQty = current.quantity + requestedQty;
          next[existingIndex] = {
            ...current,
            moq,
            quantity: nextQty,
            ...(availAfter !== undefined ? { stock: availAfter + nextQty } : {}),
          };
        } else {
          next.push({
            ...item,
            moq,
            orderType: 'WHOLESALE',
            quantity: requestedQty,
            ...(availAfter !== undefined ? { stock: availAfter + requestedQty } : {}),
          });
        }
      }
      return next;
    });
    window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
  };

  const addWholesaleItem = async (item) => {
    await addWholesaleItems([item]);
  };

  const removeWholesaleItem = async (variantId) => {
    setWholesaleItems((prev) => prev.filter((i) => i.variantId !== variantId));
    try {
      await reservationService.releaseReservation(variantId);
      await syncReservationsFromServer();
      window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
    } catch {
      // Ignore release failure
    }
  };

  const updateWholesaleQty = async (variantId, requestedQty) => {
    const qty = parseInt(requestedQty, 10);
    if (Number.isNaN(qty)) return;
    const reqGen = syncGenRef.current;
    const current = wholesaleItems.find((i) => i.variantId === variantId);
    const moq = parseInt(current?.moq, 10) || 1;
    const clampedQty = Math.max(moq, qty);

    const res = await reservationService.updateReservationQty(variantId, clampedQty, 'WHOLESALE');
    if (reqGen !== syncGenRef.current) return;

    if (res.data?.expiresAt) {
      setReservationExpiresAt(res.data.expiresAt);
      setReservationExpired(false);
    }
    const availAfter = res.data?.availability?.[variantId]?.availableStock;

    setWholesaleItems((prev) =>
      prev.map((item) => {
        if (item.variantId === variantId) {
          return {
            ...item,
            quantity: clampedQty,
            ...(availAfter !== undefined ? { stock: availAfter + clampedQty } : {}),
          };
        }
        return item;
      })
    );
    window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
  };

  const clearWholesaleCart = async (skipRelease = false) => {
    const toRelease = [...wholesaleItems];
    setWholesaleItems([]);
    if (!skipRelease) {
      await Promise.allSettled(toRelease.map((i) => reservationService.releaseReservation(i.variantId)));
      window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
    }
    await syncReservationsFromServer();
  };

  /**
   * Remove only successfully purchased variantIds from the corresponding storefront cart
   * (called strictly after backend confirms successful order creation).
   */
  const removePurchasedItems = async (orderType = 'RETAIL', variantIds = []) => {
    const idSet = new Set(variantIds.map((id) => Number(id)));
    if (idSet.size === 0) return;
    if (orderType === 'WHOLESALE') {
      setWholesaleItems((prev) => prev.filter((item) => !idSet.has(Number(item.variantId))));
    } else {
      setRetailItems((prev) => prev.filter((item) => !idSet.has(Number(item.variantId))));
    }
    await syncReservationsFromServer();
    window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
  };

  const revalidateReservations = async (orderType = 'RETAIL') => {
    const targetItems = orderType === 'WHOLESALE' ? wholesaleItems : retailItems;
    if (targetItems.length === 0) return;
    const reqGen = syncGenRef.current;
    const res = await reservationService.reserveItems(
      targetItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      orderType,
      'set'
    );
    if (reqGen !== syncGenRef.current) return;
    if (res.data?.expiresAt) {
      setReservationExpiresAt(res.data.expiresAt);
      setReservationExpired(false);
    }
    window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
  };

  // Totals
  const retailTotalItems = retailItems.reduce((sum, i) => sum + (i.quantity || 0), 0);
  const retailTotalAmount = retailItems.reduce((sum, i) => sum + (i.price || 0) * (i.quantity || 0), 0);

  const wholesaleTotalItems = wholesaleItems.reduce((sum, i) => sum + (i.quantity || 0), 0);
  const wholesaleTotalAmount = wholesaleItems.reduce((sum, i) => sum + (i.wholesalePrice || i.price || 0) * (i.quantity || 0), 0);

  return (
    <CartContext.Provider
      value={{
        // Retail Cart
        retailItems,
        addRetailItem,
        addRetailItems,
        removeRetailItem,
        updateRetailQty,
        clearRetailCart,
        retailTotalItems,
        retailTotalAmount,

        // Wholesale Cart
        wholesaleItems,
        addWholesaleItem,
        addWholesaleItems,
        removeWholesaleItem,
        updateWholesaleQty,
        clearWholesaleCart,
        wholesaleTotalItems,
        wholesaleTotalAmount,

        // Post-checkout scoped removal
        removePurchasedItems,

        // Stock Reservation Metadata
        reservationExpiresAt,
        reservationExpired,
        revalidateReservations,
        syncReservationsFromServer,

        // Backward Compatibility for existing retail components
        items: retailItems,
        addItem: addRetailItem,
        removeItem: removeRetailItem,
        updateQty: updateRetailQty,
        clearCart: clearRetailCart,
        totalItems: retailTotalItems,
        totalAmount: retailTotalAmount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}

export default CartContext;
