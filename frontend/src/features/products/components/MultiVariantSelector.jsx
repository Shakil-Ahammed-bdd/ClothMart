// frontend/src/features/products/components/MultiVariantSelector.jsx
// Reusable multi-size & multi-color variant matrix selector for Retail & Wholesale Quick View / Details.

import { useState, useMemo } from 'react';
import { ShoppingCart, Check, AlertCircle, Layers } from 'lucide-react';
import Button from '../../../components/common/Button.jsx';
import { formatPrice } from '../../../utils/formatters.js';

export default function MultiVariantSelector({
  product,
  orderType = 'RETAIL',
  onAddVariants,
  existingCartItems = [],
}) {
  const variants = product?.variants || [];
  const isWholesale = orderType === 'WHOLESALE';
  const unitPrice = isWholesale ? Number(product?.wholesalePrice || 0) : Number(product?.retailPrice || 0);
  const moq = isWholesale ? parseInt(product?.moq, 10) || 1 : 1;

  const [quantities, setQuantities] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const cartQtyByVariant = useMemo(() => {
    const map = new Map();
    for (const item of existingCartItems) {
      map.set(item.variantId, (map.get(item.variantId) || 0) + (item.quantity || 0));
    }
    return map;
  }, [existingCartItems]);

  const colors = useMemo(() => [...new Set(variants.map((v) => v.color))], [variants]);
  const [activeColor, setActiveColor] = useState(colors[0] || '');

  const visibleVariants = useMemo(
    () => (activeColor ? variants.filter((v) => v.color === activeColor) : variants),
    [variants, activeColor]
  );

  const selectedList = useMemo(
    () =>
      variants
        .map((v) => ({ variant: v, qty: parseInt(quantities[v.id], 10) || 0 }))
        .filter((entry) => entry.qty > 0),
    [variants, quantities]
  );

  const totalSelectedQty = selectedList.reduce((sum, s) => sum + s.qty, 0);
  const totalSelectedPrice = totalSelectedQty * unitPrice;

  const setVariantQty = (variant, nextQty) => {
    setError('');
    setNotice('');
    const maxAvail = Math.max(0, variant.stock || 0);
    const clamped = Math.max(0, Math.min(nextQty, maxAvail));
    setQuantities((prev) => ({
      ...prev,
      [variant.id]: clamped,
    }));
  };

  const handleAddSelected = async () => {
    setError('');
    setNotice('');
    if (selectedList.length === 0) {
      setError('Select at least one size/color variant quantity.');
      return;
    }

    if (isWholesale) {
      for (const { variant, qty } of selectedList) {
        const inCart = cartQtyByVariant.get(variant.id) || 0;
        if (inCart + qty < moq) {
          setError(`"${product.name}" (${variant.size}/${variant.color}) requires MOQ of ${moq} units per variant.`);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      await onAddVariants(selectedList);
      setNotice(`Added ${totalSelectedQty} unit(s) across ${selectedList.length} variant(s) to cart!`);
      setQuantities({});
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not reserve selected variants.');
    } finally {
      setSubmitting(false);
    }
  };

  if (variants.length === 0) {
    return (
      <div className="p-3 bg-gray-50 rounded-xl text-xs text-gray-500">
        No size/color variants configured for this product.
      </div>
    );
  }

  return (
    <div className="space-y-3 border-t border-gray-100 pt-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
          <Layers size={13} className="text-primary-600" />
          Multi-Variant Bulk / Quick Add
        </span>
        {isWholesale && moq > 1 && (
          <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
            MOQ: {moq} / variant
          </span>
        )}
      </div>

      {/* Color Tabs / Swatches */}
      {colors.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {colors.map((clr) => (
            <button
              key={clr}
              type="button"
              onClick={() => setActiveColor(clr)}
              className={`text-xs px-2.5 py-1 rounded-full border font-semibold transition ${
                activeColor === clr
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-gray-100 text-gray-700 border-gray-200 hover:bg-gray-200'
              }`}
            >
              {clr}
            </button>
          ))}
        </div>
      )}

      {/* Per-Variant Size & Quantity Rows */}
      <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
        {visibleVariants.map((v) => {
          const avail = Math.max(0, v.stock || 0);
          const inCart = cartQtyByVariant.get(v.id) || 0;
          const qty = quantities[v.id] || 0;
          const out = avail <= 0;

          return (
            <div
              key={v.id}
              className={`flex items-center justify-between gap-2 p-2 rounded-xl border text-xs ${
                out ? 'bg-gray-50 border-gray-200 opacity-60' : 'bg-white border-gray-200'
              }`}
            >
              <div>
                <div className="font-bold text-gray-900">
                  {v.color} / Size {v.size}
                </div>
                <div className="text-[11px] text-gray-500">
                  {out ? (
                    <span className="text-red-600 font-semibold">Out of Stock</span>
                  ) : (
                    <span>
                      Available: <strong className="text-emerald-700">{avail}</strong>
                      {inCart > 0 && (
                        <span className="ml-2 text-primary-700 font-semibold">• In Cart: {inCart}</span>
                      )}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={out || qty <= 0}
                  onClick={() => setVariantQty(v, qty - 1)}
                  className="w-7 h-7 rounded-lg border border-gray-300 font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40"
                >
                  -
                </button>
                <input
                  type="number"
                  min="0"
                  max={avail}
                  disabled={out}
                  value={qty}
                  onChange={(e) => setVariantQty(v, parseInt(e.target.value, 10) || 0)}
                  className="w-12 text-center input py-1 text-xs font-bold"
                />
                <button
                  type="button"
                  disabled={out || qty >= avail}
                  onClick={() => {
                    const step = isWholesale && qty === 0 && inCart === 0 ? Math.min(avail, moq) : 1;
                    setVariantQty(v, qty + step);
                  }}
                  className="w-7 h-7 rounded-lg border border-gray-300 font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary & Action */}
      {totalSelectedQty > 0 && (
        <div className="bg-primary-50/70 border border-primary-100 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-gray-700">
            Selected: <strong>{selectedList.length}</strong> variant(s) · <strong>{totalSelectedQty}</strong> pcs
          </span>
          <span className="font-black text-primary-700">{formatPrice(totalSelectedPrice)}</span>
        </div>
      )}

      {error && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-1.5">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-700 flex items-center gap-1.5 font-semibold">
          <Check size={14} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <Button
        type="button"
        variant="primary"
        fullWidth
        disabled={submitting || totalSelectedQty === 0}
        onClick={handleAddSelected}
        className="gap-2 font-bold text-xs py-2.5"
      >
        <ShoppingCart size={15} />
        {submitting ? 'Reserving Stock...' : 'Add Selected Variants to Cart'}
      </Button>
    </div>
  );
}
