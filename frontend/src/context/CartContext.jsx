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

  // ── Retail Cart Actions (Optimistic UI + Ordered Non-Blocking Reservation Queue) ──
  const retailQueueRef = useRef(Promise.resolve());
  const wholesaleQueueRef = useRef(Promise.resolve());

  const addRetailItems = useCallback((itemsToAdd = []) => {
    if (!Array.isArray(itemsToAdd) || itemsToAdd.length === 0) return Promise.resolve();
    const reqGen = syncGenRef.current;

    // Track exact deltas for safe rollback if backend fails
    const addedDeltas = itemsToAdd.map((i) => ({
      variantId: Number(i.variantId),
      qty: parseInt(i.quantity, 10) || 1,
    }));

    // 1. Optimistically update cart state immediately (0ms perceived delay — never drops consecutive clicks)
    setRetailItems((prev) => {
      const next = [...prev];
      for (const item of itemsToAdd) {
        const addQty = parseInt(item.quantity, 10) || 1;
        const existingIndex = next.findIndex((i) => Number(i.variantId) === Number(item.variantId));
        if (existingIndex > -1) {
          const existing = next[existingIndex];
          next[existingIndex] = {
            ...existing,
            quantity: existing.quantity + addQty,
          };
        } else {
          next.push({
            ...item,
            orderType: 'RETAIL',
            quantity: addQty,
          });
        }
      }
      return next;
    });

    // 2. Persist to backend sequentially in the background queue (prevents race conditions without blocking UI)
    const runTask = () =>
      reservationService
        .reserveItems(
          addedDeltas.map((d) => ({ variantId: d.variantId, quantity: d.qty })),
          'RETAIL',
          'add'
        )
        .then((res) => {
          if (reqGen !== syncGenRef.current) return;

          if (res.data?.expiresAt) {
            setReservationExpiresAt(res.data.expiresAt);
            setReservationExpired(false);
          }

          if (res.data?.availability) {
            setRetailItems((prev) =>
              prev.map((item) => {
                const availAfter = res.data.availability[item.variantId]?.availableStock;
                if (availAfter !== undefined) {
                  return { ...item, stock: availAfter + item.quantity };
                }
                return item;
              })
            );
          }
          window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
        })
        .catch((err) => {
          // Safely roll back ONLY the failed optimistic deltas
          if (reqGen === syncGenRef.current) {
            setRetailItems((prev) => {
              const next = [];
              for (const item of prev) {
                const delta = addedDeltas.find((d) => d.variantId === Number(item.variantId));
                if (!delta) {
                  next.push(item);
                } else {
                  const revertedQty = item.quantity - delta.qty;
                  if (revertedQty > 0) {
                    next.push({ ...item, quantity: revertedQty });
                  }
                }
              }
              return next;
            });
          }
          throw err;
        });

    const queuedPromise = retailQueueRef.current.then(runTask, runTask);
    retailQueueRef.current = queuedPromise.catch(() => {});
    return queuedPromise;
  }, []);

  const addRetailItem = useCallback(async (item) => {
    await addRetailItems([item]);
  }, [addRetailItems]);

  const removeRetailItem = useCallback(async (variantId) => {
    const vId = Number(variantId);
    const reqGen = syncGenRef.current;
    let removedSnapshot = null;

    // 1. Optimistically remove immediately
    setRetailItems((prev) => {
      removedSnapshot = prev.find((i) => Number(i.variantId) === vId) || null;
      return prev.filter((i) => Number(i.variantId) !== vId);
    });

    // 2. Release reservation in background (no redundant full GET sync)
    try {
      await reservationService.releaseReservation(vId);
      if (reqGen === syncGenRef.current) {
        window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
      }
    } catch (err) {
      // Restore item on real failure (ignore 404/already released)
      const status = err?.response?.status;
      if (status !== 404 && removedSnapshot && reqGen === syncGenRef.current) {
        setRetailItems((prev) => {
          if (prev.some((i) => Number(i.variantId) === vId)) return prev;
          return [...prev, removedSnapshot];
        });
      }
    }
  }, []);

  const updateRetailQty = useCallback(async (variantId, requestedQty) => {
    const vId = Number(variantId);
    const qty = parseInt(requestedQty, 10);
    if (qty <= 0) {
      await removeRetailItem(vId);
      return;
    }
    const reqGen = syncGenRef.current;
    let prevQty = null;

    // 1. Optimistic update
    setRetailItems((prev) =>
      prev.map((item) => {
        if (Number(item.variantId) === vId) {
          prevQty = item.quantity;
          return { ...item, quantity: qty };
        }
        return item;
      })
    );

    // 2. Persist in background
    try {
      const res = await reservationService.updateReservationQty(vId, qty, 'RETAIL');
      if (reqGen !== syncGenRef.current) return;

      if (res.data?.expiresAt) {
        setReservationExpiresAt(res.data.expiresAt);
        setReservationExpired(false);
      }
      const availAfter = res.data?.availability?.[vId]?.availableStock;
      if (availAfter !== undefined) {
        setRetailItems((prev) =>
          prev.map((item) =>
            Number(item.variantId) === vId
              ? { ...item, stock: availAfter + item.quantity }
              : item
          )
        );
      }
      window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
    } catch (err) {
      if (prevQty !== null && reqGen === syncGenRef.current) {
        setRetailItems((prev) =>
          prev.map((item) =>
            Number(item.variantId) === vId ? { ...item, quantity: prevQty } : item
          )
        );
      }
      throw err;
    }
  }, [removeRetailItem]);

  const clearRetailCart = useCallback(async (skipRelease = false) => {
    let toRelease = [];
    setRetailItems((prev) => {
      toRelease = [...prev];
      return [];
    });
    if (!skipRelease) {
      await Promise.allSettled(toRelease.map((i) => reservationService.releaseReservation(i.variantId)));
      window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
    }
    await syncReservationsFromServer();
  }, [syncReservationsFromServer]);

  // ── Wholesale Cart Actions (Optimistic UI + MOQ & Ordered Non-Blocking Reservation Queue) ──
  const addWholesaleItems = useCallback((itemsToAdd = []) => {
    if (!Array.isArray(itemsToAdd) || itemsToAdd.length === 0) return Promise.resolve();
    const reqGen = syncGenRef.current;

    // Validate MOQ synchronously before optimistic mutation
    for (const item of itemsToAdd) {
      const moq = parseInt(item.moq, 10) || 1;
      const requestedQty = parseInt(item.quantity, 10) || moq;
      const existing = wholesaleItems.find((i) => Number(i.variantId) === Number(item.variantId));
      if (!existing && requestedQty < moq) {
        return Promise.reject(new Error(`Cannot add below Minimum Order Quantity (MOQ) of ${moq} units.`));
      }
    }

    const addedDeltas = itemsToAdd.map((i) => {
      const moq = parseInt(i.moq, 10) || 1;
      return {
        variantId: Number(i.variantId),
        qty: parseInt(i.quantity, 10) || moq,
      };
    });

    // 1. Optimistically update wholesale cart immediately (never drops consecutive clicks)
    setWholesaleItems((prev) => {
      const next = [...prev];
      for (const item of itemsToAdd) {
        const moq = parseInt(item.moq, 10) || 1;
        const requestedQty = parseInt(item.quantity, 10) || moq;
        const existingIndex = next.findIndex((i) => Number(i.variantId) === Number(item.variantId));
        if (existingIndex > -1) {
          const current = next[existingIndex];
          next[existingIndex] = {
            ...current,
            moq,
            quantity: current.quantity + requestedQty,
          };
        } else {
          next.push({
            ...item,
            moq,
            orderType: 'WHOLESALE',
            quantity: requestedQty,
          });
        }
      }
      return next;
    });

    // 2. Persist sequentially in background queue
    const runTask = () =>
      reservationService
        .reserveItems(
          addedDeltas.map((d) => ({ variantId: d.variantId, quantity: d.qty })),
          'WHOLESALE',
          'add'
        )
        .then((res) => {
          if (reqGen !== syncGenRef.current) return;

          if (res.data?.expiresAt) {
            setReservationExpiresAt(res.data.expiresAt);
            setReservationExpired(false);
          }

          if (res.data?.availability) {
            setWholesaleItems((prev) =>
              prev.map((item) => {
                const availAfter = res.data.availability[item.variantId]?.availableStock;
                if (availAfter !== undefined) {
                  return { ...item, stock: availAfter + item.quantity };
                }
                return item;
              })
            );
          }
          window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
        })
        .catch((err) => {
          if (reqGen === syncGenRef.current) {
            setWholesaleItems((prev) => {
              const next = [];
              for (const item of prev) {
                const delta = addedDeltas.find((d) => d.variantId === Number(item.variantId));
                if (!delta) {
                  next.push(item);
                } else {
                  const revertedQty = item.quantity - delta.qty;
                  if (revertedQty > 0) {
                    next.push({ ...item, quantity: revertedQty });
                  }
                }
              }
              return next;
            });
          }
          throw err;
        });

    const queuedPromise = wholesaleQueueRef.current.then(runTask, runTask);
    wholesaleQueueRef.current = queuedPromise.catch(() => {});
    return queuedPromise;
  }, [wholesaleItems]);

  const addWholesaleItem = useCallback(async (item) => {
    await addWholesaleItems([item]);
  }, [addWholesaleItems]);

  const removeWholesaleItem = useCallback(async (variantId) => {
    const vId = Number(variantId);
    const reqGen = syncGenRef.current;
    let removedSnapshot = null;

    setWholesaleItems((prev) => {
      removedSnapshot = prev.find((i) => Number(i.variantId) === vId) || null;
      return prev.filter((i) => Number(i.variantId) !== vId);
    });

    try {
      await reservationService.releaseReservation(vId);
      if (reqGen === syncGenRef.current) {
        window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status !== 404 && removedSnapshot && reqGen === syncGenRef.current) {
        setWholesaleItems((prev) => {
          if (prev.some((i) => Number(i.variantId) === vId)) return prev;
          return [...prev, removedSnapshot];
        });
      }
    }
  }, []);

  const updateWholesaleQty = useCallback(async (variantId, requestedQty) => {
    const vId = Number(variantId);
    const qty = parseInt(requestedQty, 10);
    if (Number.isNaN(qty)) return;
    const reqGen = syncGenRef.current;
    const current = wholesaleItems.find((i) => Number(i.variantId) === vId);
    const moq = parseInt(current?.moq, 10) || 1;
    const clampedQty = Math.max(moq, qty);
    const prevQty = current?.quantity ?? null;

    setWholesaleItems((prev) =>
      prev.map((item) =>
        Number(item.variantId) === vId ? { ...item, quantity: clampedQty } : item
      )
    );

    try {
      const res = await reservationService.updateReservationQty(vId, clampedQty, 'WHOLESALE');
      if (reqGen !== syncGenRef.current) return;

      if (res.data?.expiresAt) {
        setReservationExpiresAt(res.data.expiresAt);
        setReservationExpired(false);
      }
      const availAfter = res.data?.availability?.[vId]?.availableStock;
      if (availAfter !== undefined) {
        setWholesaleItems((prev) =>
          prev.map((item) =>
            Number(item.variantId) === vId
              ? { ...item, stock: availAfter + item.quantity }
              : item
          )
        );
      }
      window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
    } catch (err) {
      if (prevQty !== null && reqGen === syncGenRef.current) {
        setWholesaleItems((prev) =>
          prev.map((item) =>
            Number(item.variantId) === vId ? { ...item, quantity: prevQty } : item
          )
        );
      }
      throw err;
    }
  }, [wholesaleItems]);

  const clearWholesaleCart = useCallback(async (skipRelease = false) => {
    let toRelease = [];
    setWholesaleItems((prev) => {
      toRelease = [...prev];
      return [];
    });
    if (!skipRelease) {
      await Promise.allSettled(toRelease.map((i) => reservationService.releaseReservation(i.variantId)));
      window.dispatchEvent(new CustomEvent('clothmart:stock-updated'));
    }
    await syncReservationsFromServer();
  }, [syncReservationsFromServer]);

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
