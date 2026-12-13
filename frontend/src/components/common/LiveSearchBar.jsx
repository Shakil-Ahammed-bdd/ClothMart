// frontend/src/components/common/LiveSearchBar.jsx
// YUSHA-inspired live product search bar & autocomplete dropdown.
// Supports debounced PostgreSQL search, Retail/Wholesale pricing, keyboard navigation, and /search?q=...

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, Loader2, ArrowRight } from 'lucide-react';
import * as retailService from '../../features/retail/services/retailService.js';
import * as wholesaleService from '../../features/wholesale/services/wholesaleService.js';
import { formatPrice } from '../../utils/formatters.js';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=200&auto=format&fit=crop&q=70';

export default function LiveSearchBar({ isOpen, onClose, isWholesale = false }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const reqSeqRef = useRef(0);

  // Auto-focus when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setHighlightedIndex(-1);
    }
  }, [isOpen]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  // Debounced live product search
  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();

    if (!trimmed) {
      reqSeqRef.current += 1;
      setSuggestions([]);
      setTotalMatches(0);
      setLoading(false);
      setError('');
      setHighlightedIndex(-1);
      return;
    }

    const seq = ++reqSeqRef.current;
    setLoading(true);
    setError('');

    const timer = setTimeout(async () => {
      try {
        const res = isWholesale
          ? await wholesaleService.getWholesaleProducts({ search: trimmed, limit: 8 })
          : await retailService.getRetailProducts({ search: trimmed, limit: 8 });

        if (seq !== reqSeqRef.current) return;
        const data = res.data || {};
        setSuggestions(data.products || []);
        setTotalMatches(data.pagination?.total || (data.products || []).length);
        setHighlightedIndex(-1);
      } catch (err) {
        if (seq !== reqSeqRef.current) return;
        setSuggestions([]);
        setTotalMatches(0);
        setError(err.response?.data?.message || 'Unable to load search suggestions.');
      } finally {
        if (seq === reqSeqRef.current) setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, isOpen, isWholesale]);

  if (!isOpen) return null;

  const trimmedQuery = query.trim();

  const navigateToProduct = (product) => {
    onClose();
    navigate(isWholesale ? `/shop/wholesale/${product.slug}` : `/shop/retail/${product.slug}`);
  };

  const navigateToSearchPage = () => {
    if (!trimmedQuery) return;
    onClose();
    navigate(
      isWholesale
        ? `/wholesale/shop?search=${encodeURIComponent(trimmedQuery)}`
        : `/shop?search=${encodeURIComponent(trimmedQuery)}`
    );
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }

    if (e.key === 'ArrowDown') {
      if (suggestions.length === 0) return;
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
      return;
    }

    if (e.key === 'ArrowUp') {
      if (suggestions.length === 0) return;
      e.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
        navigateToProduct(suggestions[highlightedIndex]);
      } else if (trimmedQuery) {
        navigateToSearchPage();
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="border-t border-gray-100 bg-white shadow-md relative z-50 animate-fade-in"
    >
      <div className="container-page max-w-5xl py-3">
        <div className="relative flex items-center gap-2">
          <Search size={18} className="text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search products, categories, or styles..."
            aria-label="Search products"
            aria-autocomplete="list"
            aria-expanded={Boolean(trimmedQuery)}
            className="w-full py-1.5 text-sm sm:text-base text-gray-900 placeholder:text-gray-400 bg-transparent focus:outline-none"
          />
          {loading && <Loader2 size={16} className="animate-spin text-primary-600 shrink-0" />}
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="text-xs font-medium text-gray-400 hover:text-gray-700 px-1.5"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 text-gray-500 hover:text-gray-900 rounded-lg transition shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* Autocomplete Dropdown directly below input */}
        {trimmedQuery && (
          <div
            role="listbox"
            className="mt-2 bg-white border border-gray-200 rounded-lg shadow-xl max-h-[420px] overflow-y-auto divide-y divide-gray-100"
          >
            {loading && suggestions.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-gray-500">
                Searching ClothMart catalogue...
              </div>
            ) : error ? (
              <div className="px-4 py-4 text-center text-xs text-red-600 font-medium">
                {error}
              </div>
            ) : suggestions.length === 0 ? (
              <div className="px-4 py-6 text-center">
                <p className="text-sm font-medium text-gray-800">
                  No products found for &ldquo;{trimmedQuery}&rdquo;
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Try another keyword or browse our categories.
                </p>
              </div>
            ) : (
              <>
                {suggestions.map((product, idx) => {
                  const thumb =
                    product.images?.find((i) => i.isPrimary)?.url ||
                    product.images?.[0]?.url ||
                    FALLBACK_IMG;
                  const activePrice = isWholesale ? product.wholesalePrice : product.retailPrice;
                  const discountPct = isWholesale
                    ? Number(product.wholesaleDiscountPct || 0)
                    : Number(product.retailDiscountPct || 0);
                  const hasDiscount =
                    discountPct > 0 && Number(product.basePrice) > Number(activePrice);
                  const isHighlighted = idx === highlightedIndex;

                  return (
                    <button
                      key={product.id}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => navigateToProduct(product)}
                      className={`w-full text-left px-4 py-3 flex items-center gap-3.5 transition ${
                        isHighlighted ? 'bg-primary-50/70' : 'hover:bg-gray-50'
                      }`}
                    >
                      <img
                        src={thumb}
                        alt={product.name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                        className="w-14 h-14 rounded-md object-cover border border-gray-200 bg-gray-50 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {product.name}
                        </p>
                        <div className="mt-0.5 flex items-baseline gap-2 flex-wrap">
                          <span className="text-sm font-bold text-primary-600">
                            {formatPrice(activePrice)}
                          </span>
                          {hasDiscount && (
                            <>
                              <span className="text-xs text-gray-400 line-through">
                                {formatPrice(product.basePrice)}
                              </span>
                              <span className="text-[10px] font-bold bg-primary-50 text-primary-700 px-1.5 py-0.5 rounded">
                                -{Math.round(discountPct)}%
                              </span>
                            </>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-gray-500 truncate">
                          ClothMart{product.category?.name ? ` · ${product.category.name}` : ''}
                        </p>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={navigateToSearchPage}
                  className="w-full px-4 py-2.5 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-primary-600 flex items-center justify-center gap-1.5 transition"
                >
                  <span>
                    View all {totalMatches} result{totalMatches === 1 ? '' : 's'} for &ldquo;{trimmedQuery}&rdquo;
                  </span>
                  <ArrowRight size={13} />
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
