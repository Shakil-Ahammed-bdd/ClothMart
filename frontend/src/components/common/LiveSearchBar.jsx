// frontend/src/components/common/LiveSearchBar.jsx
// Real-time smart search autocomplete dropdown matching the reference layout.
// Features: 180ms debounce, in-memory TTL cache (Retail/Wholesale isolated),
// stale-request cancellation, matching text highlight, keyboard ArrowUp/ArrowDown/Enter/Escape navigation.

import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, Loader2, ArrowRight } from 'lucide-react';
import * as retailService from '../../features/retail/services/retailService.js';
import * as wholesaleService from '../../features/wholesale/services/wholesaleService.js';
import { formatPrice } from '../../utils/formatters.js';
import { PRODUCT_IMAGE_PLACEHOLDER, getProductDisplayImageUrl } from '../../utils/productImage.js';

const SUGGESTION_CACHE_TTL_MS = 60 * 1000;
const MAX_CACHE_ENTRIES = 50;
const suggestionCache = new Map();

function readCache(key) {
  const entry = suggestionCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > SUGGESTION_CACHE_TTL_MS) {
    suggestionCache.delete(key);
    return null;
  }
  return entry;
}

function writeCache(key, products, total) {
  if (suggestionCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = suggestionCache.keys().next().value;
    if (oldestKey !== undefined) suggestionCache.delete(oldestKey);
  }
  suggestionCache.set(key, { ts: Date.now(), products, total });
}

function findPrefixCache(prefixKey, trimmedLower, isWholesale) {
  const scopePrefix = isWholesale ? 'WHOLESALE:' : 'RETAIL:';
  // Walk backwards from length-1 down to 1 to find the closest cached prefix
  for (let len = trimmedLower.length - 1; len >= 1; len -= 1) {
    const candidate = readCache(`${scopePrefix}${trimmedLower.slice(0, len)}`);
    if (candidate && candidate.products.length > 0) {
      const words = trimmedLower.split(/\s+/).filter(Boolean);
      const filtered = candidate.products.filter((p) => {
        const hay = `${p.name || ''} ${p.category?.name || ''}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      });
      if (filtered.length > 0) {
        return { products: filtered, total: filtered.length };
      }
    }
  }
  return null;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightMatch({ text = '', query = '' }) {
  const cleanQuery = query.trim();
  if (!cleanQuery || !text) return text;
  const words = [...new Set(cleanQuery.split(/\s+/).filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  if (words.length === 0) return text;

  const regex = new RegExp(`(${words.join('|')})`, 'gi');
  const parts = String(text).split(regex);
  const lowerSet = new Set(cleanQuery.toLowerCase().split(/\s+/).filter(Boolean));

  return parts.map((part, idx) =>
    lowerSet.has(part.toLowerCase()) ? (
      <mark key={idx} className="bg-primary-100/80 text-primary-900 rounded px-0.5 font-semibold">
        {part}
      </mark>
    ) : (
      part
    )
  );
}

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
  const itemRefs = useRef([]);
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

  // Keep keyboard-highlighted option scrolled into view
  useEffect(() => {
    if (highlightedIndex >= 0 && itemRefs.current[highlightedIndex]) {
      itemRefs.current[highlightedIndex].scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex]);

  // Debounced live product search (80ms) with exact cache, instant prefix preview, & stale-request cancellation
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

    const lower = trimmed.toLowerCase();
    const cacheKey = `${isWholesale ? 'WHOLESALE' : 'RETAIL'}:${lower}`;
    const cached = readCache(cacheKey);
    if (cached) {
      reqSeqRef.current += 1;
      setSuggestions(cached.products);
      setTotalMatches(cached.total);
      setLoading(false);
      setError('');
      setHighlightedIndex(-1);
      return;
    }

    // Immediately show matching cached prefix items while fresh backend request completes
    const prefixHit = findPrefixCache(cacheKey, lower, isWholesale);
    if (prefixHit) {
      setSuggestions(prefixHit.products);
      setTotalMatches(prefixHit.total);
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
        const list = Array.isArray(data.products) ? data.products : [];
        const total = data.pagination?.total ?? list.length;

        // Deduplicate by product.id
        const seen = new Set();
        const unique = list.filter((item) => {
          if (!item || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        });

        writeCache(cacheKey, unique, total);
        setSuggestions(unique);
        setTotalMatches(total);
        setHighlightedIndex(-1);
      } catch (err) {
        if (seq !== reqSeqRef.current) return;
        if (!prefixHit) {
          setSuggestions([]);
          setTotalMatches(0);
        }
        setError(err.response?.data?.message || 'Unable to load search suggestions.');
      } finally {
        if (seq === reqSeqRef.current) setLoading(false);
      }
    }, 80);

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
      className="border-t border-gray-100 bg-white shadow-md relative z-[60] animate-fade-in"
    >
      <div className="container-page max-w-5xl py-3 relative">
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={navigateToSearchPage}
            disabled={!trimmedQuery}
            aria-label="Submit search"
            className="text-gray-400 hover:text-primary-600 disabled:hover:text-gray-400 transition shrink-0"
          >
            <Search size={18} />
          </button>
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
              className="text-xs font-medium text-gray-400 hover:text-gray-700 px-1.5 shrink-0"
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

        {/* Autocomplete Dropdown floating strictly ABOVE the banner (zero layout shift) */}
        {trimmedQuery && (
          <div
            role="listbox"
            className="absolute left-4 right-4 sm:left-6 sm:right-6 lg:left-8 lg:right-8 top-full z-[70] bg-white border border-gray-200 rounded-b-xl rounded-t-md shadow-2xl max-h-[70vh] overflow-y-auto overscroll-contain divide-y divide-gray-100"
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
                  const thumb = getProductDisplayImageUrl(product.images);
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
                      ref={(el) => { itemRefs.current[idx] = el; }}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => navigateToProduct(product)}
                      className={`w-full text-left px-4 py-3 flex items-center gap-3.5 transition ${
                        isHighlighted ? 'bg-gray-100' : 'hover:bg-gray-50'
                      }`}
                    >
                      <img
                        src={thumb}
                        alt={product.name}
                        onError={(e) => {
                          e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER;
                        }}
                        className="w-14 h-14 rounded-lg object-contain border border-gray-100 bg-gray-50 p-0.5 shrink-0"
                        loading="lazy"
                        decoding="async"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          <HighlightMatch text={product.name} query={trimmedQuery} />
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
                          {product.category?.name ? product.category.name : 'ClothMart'}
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
