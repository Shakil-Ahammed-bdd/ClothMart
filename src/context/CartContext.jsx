// frontend/src/context/CartContext.jsx
// Complete shopping cart state for ClothMart.
// Strictly separates Retail and Wholesale shopping carts.
// Prevents mixing retail and wholesale items in checkout.
// Enforces Minimum Order Quantity (MOQ) and stock bounds on wholesale items.

import { createContext, useContext, useState, useEffect } from 'react';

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

  // ── Retail Cart Actions ──
  const addRetailItem = (item) => {
    setRetailItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.variantId === item.variantId);
      const addQty = parseInt(item.quantity, 10) || 1;

      if (existingIndex > -1) {
        const existing = prev[existingIndex];
        const newQty = Math.min(existing.quantity + addQty, item.stock);
        const updated = [...prev];
        updated[existingIndex] = { ...existing, quantity: newQty };
        return updated;
      }

      const initialQty = Math.min(addQty, item.stock);
      if (initialQty <= 0) return prev;

      return [...prev, { ...item, orderType: 'RETAIL', quantity: initialQty }];
    });
  };

  const removeRetailItem = (variantId) => {
    setRetailItems((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const updateRetailQty = (variantId, requestedQty) => {
    const qty = parseInt(requestedQty, 10);
    if (qty <= 0) {
      removeRetailItem(variantId);
      return;
    }

    setRetailItems((prev) =>
      prev.map((item) => {
        if (item.variantId === variantId) {
          const validQty = Math.min(qty, item.stock);
          return { ...item, quantity: validQty };
        }
        return item;
      })
    );
  };

  const clearRetailCart = () => {
    setRetailItems([]);
  };

  // ── Wholesale Cart Actions (With MOQ & Stock Rules) ──
  const addWholesaleItem = (item) => {
    const moq = parseInt(item.moq, 10) || 1;
    const requestedQty = parseInt(item.quantity, 10) || moq;

    // Enforce MOQ
    if (requestedQty < moq) {
      throw new Error(`Cannot add below Minimum Order Quantity (MOQ) of ${moq} units.`);
    }

    setWholesaleItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.variantId === item.variantId);

      if (existingIndex > -1) {
        const existing = prev[existingIndex];
        const newQty = Math.min(existing.quantity + requestedQty, item.stock);
        const updated = [...prev];
        updated[existingIndex] = { ...existing, quantity: newQty };
        return updated;
      }

      const initialQty = Math.min(requestedQty, item.stock);
      if (initialQty < moq) {
        throw new Error(`Available stock (${item.stock}) is less than MOQ (${moq}).`);
      }

      return [...prev, { ...item, orderType: 'WHOLESALE', quantity: initialQty }];
    });
  };

  const removeWholesaleItem = (variantId) => {
    setWholesaleItems((prev) => prev.filter((i) => i.variantId !== variantId));
  };

  const updateWholesaleQty = (variantId, requestedQty) => {
    const qty = parseInt(requestedQty, 10);
    setWholesaleItems((prev) =>
      prev
        .map((item) => {
          if (item.variantId === variantId) {
            const moq = item.moq || 1;
            if (qty < moq) {
              // Cannot be reduced below MOQ; if 0, user should explicitly remove
              return null;
            }
            const validQty = Math.min(qty, item.stock);
            return { ...item, quantity: validQty };
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const clearWholesaleCart = () => {
    setWholesaleItems([]);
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
        removeRetailItem,
        updateRetailQty,
        clearRetailCart,
        retailTotalItems,
        retailTotalAmount,

        // Wholesale Cart
        wholesaleItems,
        addWholesaleItem,
        removeWholesaleItem,
        updateWholesaleQty,
        clearWholesaleCart,
        wholesaleTotalItems,
        wholesaleTotalAmount,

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
