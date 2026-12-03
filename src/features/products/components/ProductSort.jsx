// frontend/src/features/products/components/ProductSort.jsx
// Reusable sorting dropdown for product listings.

import { ArrowUpDown } from 'lucide-react';

export default function ProductSort({ value = 'newest', onChange }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-gray-500 font-medium flex items-center gap-1">
        <ArrowUpDown size={14} /> Sort By:
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="text-xs font-semibold bg-white border border-gray-200 rounded-lg px-3 py-2 text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary-500"
      >
        <option value="newest">Newest Arrivals</option>
        <option value="price_asc">Price: Low to High</option>
        <option value="price_desc">Price: High to Low</option>
      </select>
    </div>
  );
}
