// frontend/src/features/products/components/ProductFilters.jsx
// Reusable sidebar filters: Category, Price Range, Size, and Color.

import { useState } from 'react';
import { Filter, RotateCcw, ChevronRight } from 'lucide-react';
import Button from '../../../components/common/Button.jsx';

const SIZES = ['S', 'M', 'L', 'XL', 'XXL', '30', '32', '34'];
const COLORS = [
  'Black', 'White', 'Navy Blue', 'Sky Blue', 'Dark Indigo',
  'Faded Black', 'Maroon', 'Emerald Green', 'Charcoal Grey',
  'Olive Green', 'Beige',
];

export default function ProductFilters({
  categories = [],
  selectedCategory = '',
  selectedSize = '',
  selectedColor = '',
  minPrice = '',
  maxPrice = '',
  onSelectCategory,
  onSelectSize,
  onSelectColor,
  onPriceChange,
  onResetFilters,
}) {
  const [localMin, setLocalMin] = useState(minPrice);
  const [localMax, setLocalMax] = useState(maxPrice);

  const handleApplyPrice = (e) => {
    e.preventDefault();
    onPriceChange(localMin, localMax);
  };

  const handleReset = () => {
    setLocalMin('');
    setLocalMax('');
    onResetFilters();
  };

  const hasActiveFilters = Boolean(
    selectedCategory || selectedSize || selectedColor || minPrice || maxPrice
  );

  const visibleCategories = categories.filter(
    (cat) => cat?.name?.trim().toLowerCase() !== 'apparel'
  );

  return (
    <aside className="w-full bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-gray-100">
        <h3 className="font-bold text-gray-900 text-sm flex items-center gap-2">
          <Filter size={16} className="text-primary-600" /> Filters
        </h3>
        {hasActiveFilters && (
          <button
            onClick={handleReset}
            className="text-xs text-primary-600 hover:text-primary-700 font-semibold flex items-center gap-1"
          >
            <RotateCcw size={12} /> Reset
          </button>
        )}
      </div>

      {/* 1. Category Filter */}
      <div>
        <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5">
          Categories
        </h4>
        <div className="space-y-1">
          <button
            onClick={() => onSelectCategory('')}
            className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg flex items-center justify-between transition ${
              !selectedCategory
                ? 'bg-primary-50 text-primary-700 font-bold'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <span>All Categories</span>
            <ChevronRight size={12} className={!selectedCategory ? 'text-primary-600' : 'text-gray-300'} />
          </button>
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(String(cat.id))}
              className={`w-full text-left text-xs px-2.5 py-1.5 rounded-lg flex items-center justify-between transition ${
                selectedCategory === String(cat.id)
                  ? 'bg-primary-50 text-primary-700 font-bold'
                  : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              <span>{cat.name}</span>
              <span className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-full">
                {cat.productCount}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Price Range Filter (BDT) */}
      <div className="pt-4 border-t border-gray-100">
        <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5">
          Price Range (৳)
        </h4>
        <form onSubmit={handleApplyPrice} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-gray-400 font-medium">Min (৳)</label>
              <input
                type="number"
                placeholder="500"
                value={localMin}
                onChange={(e) => setLocalMin(e.target.value)}
                className="input py-1.5 px-2 text-xs"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-400 font-medium">Max (৳)</label>
              <input
                type="number"
                placeholder="5000"
                value={localMax}
                onChange={(e) => setLocalMax(e.target.value)}
                className="input py-1.5 px-2 text-xs"
              />
            </div>
          </div>
          <Button type="submit" variant="secondary" size="sm" fullWidth className="text-xs py-1.5">
            Apply Price
          </Button>
        </form>
      </div>

      {/* 3. Available Sizes */}
      <div className="pt-4 border-t border-gray-100">
        <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5">
          Sizes
        </h4>
        <div className="flex flex-wrap gap-1.5">
          {SIZES.map((sz) => {
            const isSelected = selectedSize.toLowerCase() === sz.toLowerCase();
            return (
              <button
                key={sz}
                onClick={() => onSelectSize(isSelected ? '' : sz)}
                className={`text-xs px-2.5 py-1 rounded-md font-semibold border transition ${
                  isSelected
                    ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-primary-400'
                }`}
              >
                {sz}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Available Colors */}
      <div className="pt-4 border-t border-gray-100">
        <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2.5">
          Colors
        </h4>
        <div className="flex flex-wrap gap-1.5">
          {COLORS.map((clr) => {
            const isSelected = selectedColor.toLowerCase() === clr.toLowerCase();
            return (
              <button
                key={clr}
                onClick={() => onSelectColor(isSelected ? '' : clr)}
                className={`text-xs px-2.5 py-1 rounded-full border transition ${
                  isSelected
                    ? 'bg-gray-900 text-white border-gray-900 font-bold'
                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }`}
              >
                {clr}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
