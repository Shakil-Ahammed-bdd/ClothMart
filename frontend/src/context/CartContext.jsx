// frontend/src/context/CartContext.jsx
// Complete shopping cart state for ClothMart.
// Strictly separates Retail and Wholesale shopping carts.
// Prevents mixing retail and wholesale items in checkout.
// Enforces Minimum Order Quantity (MOQ) and stock bounds on wholesale items.

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as reservationService from '../services/reservationService.js';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  // ── 1. Retail Cart State ──
  const [retailItems, setRetailItems] = useState(() => {
    try {
      const saved = localStorage.getItem('clothmart_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // ── 2. Wholesale Cart State ──
  const [wholesaleItems, setWholesaleItems] = useState(() => {
    try {
      const saved = localStorage.getItem('clothmart_wholesale_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [reservationExpiresAt, setReservationExpiresAt] = useState(null);
  const [reservationExpired, setReservationExpired] = useState(false);

  const syncReservationsFromServer = useCallback(async () => {
    try {
      const res = await reservationService.getReservations();
      const active = res.data?.active || [];
      setReservationExpired(Boolean(res.data?.hasExpired));
      if (active.length > 0) {
        const soonest = active[0].expiresAt;
        setReservationExpiresAt(soonest);
      } else {
        setReservationExpiresAt(null);
      }
    } catch {
      // Ignore background sync failure
    }
  }, []);

  useEffect(() => {
    syncReservationsFromServer();
    const handleUserLogin = async () => {
      try {
        await reservationService.mergeGuestReservations();
      } catch {
        // Ignore merge errors
      }
      syncReservationsFromServer();
    };
    window.addEventListener('clothmart:user-logged-in', handleUserLogin);
    return () => window.removeEventListener('clothmart:user-logged-in', handleUserLogin);
  }, [syncReservationsFromServer]);

  // Persist Retail Cart
  useEffect(() => {
    try {
      localStorage.setItem('clothmart_cart', JSON.stringify(retailItems));
    } catch (e) {
      console.warn('Could not persist retail cart to localStorage', e);
    }
  }, [retailItems]);

  // Persist Wholesale Cart
  useEffect(() => {
    try {
      localStorage.setItem('clothmart_wholesale_cart', JSON.stringify(wholesaleItems));
    } catch (e) {
      console.warn('Could not persist wholesale cart to localStorage', e);
    }
  }, [wholesaleItems]);

  // ── Retail Cart Actions (With Authoritative Stock Reservations) ──
  const addRetailItems = async (itemsToAdd = []) => {
    if (!Array.isArray(itemsToAdd) || itemsToAdd.length === 0) return;

    const res = await reservationService.reserveItems(
      itemsToAdd.map((i) => ({ variantId: i.variantId, quantity: parseInt(i.quantity, 10) || 1 })),
      'RETAIL',
      'add'
    );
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

    const res = await reservationService.updateReservationQty(variantId, qty, 'RETAIL');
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
    const current = wholesaleItems.find((i) => i.variantId === variantId);
    const moq = parseInt(current?.moq, 10) || 1;
    const clampedQty = Math.max(moq, qty);

    const res = await reservationService.updateReservationQty(variantId, clampedQty, 'WHOLESALE');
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

  const revalidateReservations = async (orderType = 'RETAIL') => {
    const targetItems = orderType === 'WHOLESALE' ? wholesaleItems : retailItems;
    if (targetItems.length === 0) return;
    const res = await reservationService.reserveItems(
      targetItems.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      orderType,
      'set'
    );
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
