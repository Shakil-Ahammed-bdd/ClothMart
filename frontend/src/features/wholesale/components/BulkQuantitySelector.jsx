// frontend/src/features/wholesale/components/BulkQuantitySelector.jsx
// Reusable bulk quantity selector for B2B wholesale ordering.
// Strictly enforces Minimum Order Quantity (MOQ) as lower bound
// and variant stock as upper bound.

import { Plus, Minus, AlertCircle } from 'lucide-react';

export default function BulkQuantitySelector({
  quantity = 1,
  moq = 1,
  maxStock = 999,
  onChange,
  disabled = false,
  size: _size = 'md',
}) {
  const safeMoq = Math.max(1, parseInt(moq, 10) || 1);
  const currentQty = Math.max(safeMoq, parseInt(quantity, 10) || safeMoq);

  const handleDecrement = (e) => {
    e?.stopPropagation();
    if (currentQty <= safeMoq) return;
    onChange(Math.max(safeMoq, currentQty - 1));
  };

  const handleIncrement = (e) => {
    e?.stopPropagation();
    if (currentQty >= maxStock) return;
    onChange(Math.min(maxStock, currentQty + 1));
  };

  const handleQuickAdd = (increment, e) => {
    e?.stopPropagation();
    const target = currentQty + increment;
    onChange(Math.min(maxStock, target));
  };

  const handleInputChange = (e) => {
    const val = parseInt(e.target.value, 10);
    if (isNaN(val)) return;
    onChange(val);
  };

  const handleBlur = () => {
    if (currentQty < safeMoq) {
      onChange(safeMoq);
    } else if (currentQty > maxStock) {
      onChange(maxStock);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {/* Main Counter */}
        <div className="inline-flex items-center border border-gray-300 rounded-lg overflow-hidden bg-white shadow-sm">
          <button
            type="button"
            onClick={handleDecrement}
            disabled={disabled || currentQty <= safeMoq}
            className="px-2.5 py-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
            title={`Minimum quantity is ${safeMoq}`}
          >
            <Minus size={14} />
          </button>

          <input
            type="number"
            value={currentQty}
            onChange={handleInputChange}
            onBlur={handleBlur}
            disabled={disabled}
            className="w-16 text-center font-bold text-xs sm:text-sm text-gray-900 focus:outline-none py-1.5"
            min={safeMoq}
            max={maxStock}
          />

          <button
            type="button"
            onClick={handleIncrement}
            disabled={disabled || currentQty >= maxStock}
            className="px-2.5 py-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
            title={`Maximum available stock is ${maxStock}`}
          >
            <Plus size={14} />
          </button>
        </div>

        {/* Quick Batch Buttons */}
        {maxStock >= safeMoq + 10 && (
          <div className="flex gap-1">
            <button
              type="button"
              onClick={(e) => handleQuickAdd(10, e)}
              disabled={disabled || currentQty + 10 > maxStock}
              className="text-[11px] font-semibold px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md transition disabled:opacity-30"
            >
              +10
            </button>
            {maxStock >= safeMoq + 25 && (
              <button
                type="button"
                onClick={(e) => handleQuickAdd(25, e)}
                disabled={disabled || currentQty + 25 > maxStock}
                className="text-[11px] font-semibold px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-md transition disabled:opacity-30"
              >
                +25
              </button>
            )}
          </div>
        )}
      </div>

      {currentQty < safeMoq && (
        <p className="text-[11px] text-red-600 flex items-center gap-1 font-medium">
          <AlertCircle size={12} /> Minimum Order Quantity (MOQ) is {safeMoq} units.
        </p>
      )}
    </div>
  );
}
