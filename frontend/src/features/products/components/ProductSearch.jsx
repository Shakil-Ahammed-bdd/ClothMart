// frontend/src/features/products/components/ProductSearch.jsx
// Reusable product search bar with clear button.

import { useState } from 'react';
import { Search, X } from 'lucide-react';

export default function ProductSearch({ value = '', onChange, placeholder = 'Search clothing by name or style...' }) {
  const [query, setQuery] = useState(value);

  const handleSubmit = (e) => {
    e.preventDefault();
    onChange(query);
  };

  const handleClear = () => {
    setQuery('');
    onChange('');
  };

  return (
    <form onSubmit={handleSubmit} className="relative w-full">
      <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        className="input pl-10 pr-24 py-2.5 text-sm rounded-xl"
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
        {query && (
          <button
            type="button"
            onClick={handleClear}
            className="p-1 text-gray-400 hover:text-gray-600 rounded-md"
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        )}
        <button
          type="submit"
          className="bg-primary-600 text-white text-xs px-3 py-1.5 rounded-lg hover:bg-primary-700 font-medium transition"
        >
          Search
        </button>
      </div>
    </form>
  );
}
