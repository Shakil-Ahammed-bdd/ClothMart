// frontend/src/features/retail/pages/ShopPage.jsx
// YUSHA-inspired Shop & Search Results Page (/shop?search=...&minPrice=...&size=...&color=...)
// Left: Collapsible Filter Sidebar (Product Flag, Price Range, Size, Color, Categories, Availability)
// Right: Sort Bar + 4-Column Product Grid + "Showing X - Y of Z results" Pagination

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ChevronRight,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  X,
  RotateCcw,
  Search,
} from 'lucide-react';
import * as retailService from '../services/retailService.js';
import RetailProductCard from '../components/RetailProductCard.jsx';
import SearchResultsSections from '../../products/components/SearchResultsSections.jsx';

const MAX_SLIDER_PRICE = 10000;
const PAGE_LIMIT = 12;

const COLOR_DOT_MAP = {
  red: '#DC2626',
  white: '#FFFFFF',
  black: '#111827',
  blue: '#2563EB',
  navy: '#1E3A8A',
  'sky blue': '#38BDF8',
  'baby blue': '#93C5FD',
  'soft blue': '#60A5FA',
  pink: '#EC4899',
  'pastel pink': '#F9A8D4',
  'soft pink': '#FBCFE8',
  'cream gold': '#FDE68A',
  green: '#16A34A',
  maroon: '#7F1D1D',
  yellow: '#EAB308',
  beige: '#E7E5E4',
};

function getColorHex(name = '') {
  const key = String(name).trim().toLowerCase();
  if (COLOR_DOT_MAP[key]) return COLOR_DOT_MAP[key];
  for (const [k, v] of Object.entries(COLOR_DOT_MAP)) {
    if (key.includes(k)) return v;
  }
  return '#9CA3AF';
}

function parseCsv(val) {
  return String(val || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function FilterCard({ title, open, onToggle, children }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between text-left"
      >
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-900">{title}</h3>
          <div className="mt-1 h-0.5 w-8 bg-primary-600 rounded-full" />
        </div>
        {open ? (
          <ChevronUp size={15} className="text-gray-500 shrink-0" />
        ) : (
          <ChevronDown size={15} className="text-gray-500 shrink-0" />
        )}
      </button>
      {open && <div className="mt-3.5">{children}</div>}
    </div>
  );
}

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Read URL-synchronized state (supporting both ?search= and ?q=)
  const searchQuery = searchParams.get('search') ?? searchParams.get('q') ?? '';
  const selectedCategoryIds = parseCsv(searchParams.get('category'));
  const selectedSizes = parseCsv(searchParams.get('size'));
  const selectedColors = parseCsv(searchParams.get('color'));
  const minPriceParam = searchParams.get('minPrice') || '';
  const maxPriceParam = searchParams.get('maxPrice') || '';
  const inStockParam = searchParams.get('inStock') || '';
  const newArrivalParam = searchParams.get('newArrival') === 'true';
  const bestSellerParam = searchParams.get('bestSeller') === 'true';
  const onSaleParam = searchParams.get('onSale') === 'true';
  const featuredParam = searchParams.get('featured') === 'true';
  const sortByParam = searchParams.get('sortBy') || 'default';
  const currentPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  // Local UI state for price sliders & search input
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [sliderMin, setSliderMin] = useState(minPriceParam ? Number(minPriceParam) : 0);
  const [sliderMax, setSliderMax] = useState(
    maxPriceParam ? Number(maxPriceParam) : MAX_SLIDER_PRICE
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [openSections, setOpenSections] = useState({
    flag: true,
    price: true,
    size: true,
    color: true,
    category: true,
    availability: true,
  });

  // Data state
  const [categories, setCategories] = useState([]);
  const [facets, setFacets] = useState({ sizes: [], colors: [] });
  const [products, setProducts] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [matchingIds, setMatchingIds] = useState([]);
  const [remainingProducts, setRemainingProducts] = useState([]);
  const [remainingTotal, setRemainingTotal] = useState(0);
  const [remainingPage, setRemainingPage] = useState(1);
  const [remainingTotalPages, setRemainingTotalPages] = useState(1);
  const [loadingMoreRemaining, setLoadingMoreRemaining] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    setSliderMin(minPriceParam ? Number(minPriceParam) : 0);
    setSliderMax(maxPriceParam ? Number(maxPriceParam) : MAX_SLIDER_PRICE);
  }, [minPriceParam, maxPriceParam]);

  useEffect(() => {
    document.title = searchQuery
      ? `Search: ${searchQuery} | Shop | ClothMart`
      : 'Shop All Products | ClothMart';
  }, [searchQuery]);

  useEffect(() => {
    retailService
      .getCategories()
      .then((res) => {
        const list = (res.data || []).filter(
          (c) => c?.name?.trim().toLowerCase() !== 'apparel'
        );
        setCategories(list);
      })
      .catch(() => {});
  }, []);

  // Helper to update URL search params cleanly (resets page to 1 unless page explicitly set)
  const updateParams = useCallback(
    (mutator, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams);
      // Normalize ?q= into ?search=
      if (next.has('q') && !next.has('search')) {
        next.set('search', next.get('q'));
      }
      next.delete('q');
      mutator(next);
      if (resetPage) next.delete('page');
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

  // Fetch products from PostgreSQL API
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        sortBy: sortByParam,
        page: currentPage,
        limit: PAGE_LIMIT,
      };
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
        params.includeRemaining = 'true';
        params.remainingPage = 1;
        params.remainingLimit = PAGE_LIMIT;
      }
      if (selectedCategoryIds.length > 0) params.categoryId = selectedCategoryIds.join(',');
      if (selectedSizes.length > 0) params.size = selectedSizes.join(',');
      if (selectedColors.length > 0) params.color = selectedColors.join(',');
      if (minPriceParam) params.minPrice = minPriceParam;
      if (maxPriceParam) params.maxPrice = maxPriceParam;
      if (inStockParam) params.inStock = inStockParam;
      if (newArrivalParam) params.newArrival = 'true';
      if (bestSellerParam) params.bestSeller = 'true';
      if (onSaleParam) params.onSale = 'true';
      if (featuredParam) params.featured = 'true';

      const res = await retailService.getRetailProducts(params);

      const data = res.data || {};
      setProducts(data.products || []);
      if (data.facets) setFacets(data.facets);
      setTotalProducts(data.pagination?.total ?? (data.products || []).length);
      setTotalPages(data.pagination?.totalPages || 1);

      if (searchQuery.trim()) {
        setMatchingIds(data.matchingIds || []);
        setRemainingProducts(data.remainingProducts || []);
        setRemainingTotal(data.remainingPagination?.total ?? 0);
        setRemainingPage(data.remainingPagination?.page || 1);
        setRemainingTotalPages(data.remainingPagination?.totalPages || 1);
      } else {
        setMatchingIds([]);
        setRemainingProducts([]);
        setRemainingTotal(0);
        setRemainingPage(1);
        setRemainingTotalPages(1);
      }
    } catch (err) {
      setProducts([]);
      setTotalProducts(0);
      setTotalPages(1);
      setMatchingIds([]);
      setRemainingProducts([]);
      setRemainingTotal(0);
      setError(err.response?.data?.message || 'Unable to load products. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [
    sortByParam,
    currentPage,
    searchQuery,
    selectedCategoryIds.join(','),
    selectedSizes.join(','),
    selectedColors.join(','),
    minPriceParam,
    maxPriceParam,
    inStockParam,
    newArrivalParam,
    bestSellerParam,
    onSaleParam,
    featuredParam,
  ]);

  const handleLoadMoreRemaining = async () => {
    if (loadingMoreRemaining || remainingPage >= remainingTotalPages) return;
    try {
      setLoadingMoreRemaining(true);
      const nextPage = remainingPage + 1;
      const params = {
        sortBy: sortByParam,
        page: nextPage,
        limit: PAGE_LIMIT,
      };
      if (matchingIds.length > 0) params.excludeIds = matchingIds.join(',');
      if (selectedCategoryIds.length > 0) params.categoryId = selectedCategoryIds.join(',');
      if (selectedSizes.length > 0) params.size = selectedSizes.join(',');
      if (selectedColors.length > 0) params.color = selectedColors.join(',');
      if (minPriceParam) params.minPrice = minPriceParam;
      if (maxPriceParam) params.maxPrice = maxPriceParam;
      if (inStockParam) params.inStock = inStockParam;
      if (newArrivalParam) params.newArrival = 'true';
      if (bestSellerParam) params.bestSeller = 'true';
      if (onSaleParam) params.onSale = 'true';
      if (featuredParam) params.featured = 'true';

      const res = await retailService.getRetailProducts(params);
      const nextList = res.data?.products || [];
      setRemainingProducts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...nextList.filter((p) => !seen.has(p.id))];
      });
      setRemainingPage(res.data?.pagination?.page || nextPage);
      setRemainingTotalPages(res.data?.pagination?.totalPages || remainingTotalPages);
    } catch {
      // ignore transient load-more failure
    } finally {
      setLoadingMoreRemaining(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const toggleCsvParam = (key, value, currentArr) => {
    const exists = currentArr.some((x) => x.toLowerCase() === value.toLowerCase());
    const nextArr = exists
      ? currentArr.filter((x) => x.toLowerCase() !== value.toLowerCase())
      : [...currentArr, value];
    updateParams((p) => {
      if (nextArr.length > 0) p.set(key, nextArr.join(','));
      else p.delete(key);
    });
  };

  const handleApplyPrice = (minVal, maxVal) => {
    updateParams((p) => {
      if (minVal > 0) p.set('minPrice', String(minVal));
      else p.delete('minPrice');
      if (maxVal < MAX_SLIDER_PRICE) p.set('maxPrice', String(maxVal));
      else p.delete('maxPrice');
    });
  };

  const handleClearAll = () => {
    setSearchParams(searchQuery ? { search: searchQuery } : {});
  };

  const handleClearEverything = () => {
    setSearchParams({});
  };

  const activeFilterCount =
    selectedCategoryIds.length +
    selectedSizes.length +
    selectedColors.length +
    (minPriceParam ? 1 : 0) +
    (maxPriceParam ? 1 : 0) +
    (inStockParam ? 1 : 0) +
    (newArrivalParam ? 1 : 0) +
    (bestSellerParam ? 1 : 0) +
    (onSaleParam ? 1 : 0) +
    (featuredParam ? 1 : 0);

  const startIdx = totalProducts === 0 ? 0 : (currentPage - 1) * PAGE_LIMIT + 1;
  const endIdx = Math.min(totalProducts, currentPage * PAGE_LIMIT);

  const renderSidebarContent = () => (
    <div className="space-y-4">
      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={handleClearAll}
          className="w-full py-2 px-3 rounded-xl bg-primary-50 hover:bg-primary-100 text-primary-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition border border-primary-200"
        >
          <RotateCcw size={13} /> Clear Filters ({activeFilterCount})
        </button>
      )}

      {/* 1. Product Flag */}
      <FilterCard
        title="Product Flag"
        open={openSections.flag}
        onToggle={() => setOpenSections((s) => ({ ...s, flag: !s.flag }))}
      >
        <div className="space-y-2 text-xs text-gray-700">
          {[
            ['bestSeller', 'Best Selling', bestSellerParam],
            ['newArrival', 'New Arrival', newArrivalParam],
            ['onSale', 'Offered Items', onSaleParam],
            ['featured', 'Featured Collection', featuredParam],
          ].map(([paramKey, label, checked]) => (
            <label key={paramKey} className="flex items-center gap-2.5 cursor-pointer hover:text-primary-600">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) =>
                  updateParams((p) => {
                    if (e.target.checked) p.set(paramKey, 'true');
                    else p.delete(paramKey);
                  })
                }
                className="rounded text-primary-600 focus:ring-primary-500"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </FilterCard>

      {/* 2. Price Range */}
      <FilterCard
        title="Price Range"
        open={openSections.price}
        onToggle={() => setOpenSections((s) => ({ ...s, price: !s.price }))}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-gray-800">
            <span>৳{sliderMin.toLocaleString()}</span>
            <span>৳{sliderMax.toLocaleString()}</span>
          </div>

          <div className="space-y-2">
            <input
              type="range"
              min={0}
              max={MAX_SLIDER_PRICE}
              step={100}
              value={sliderMin}
              aria-label="Minimum price slider"
              onChange={(e) => {
                const v = Math.min(Number(e.target.value), sliderMax - 100);
                setSliderMin(v);
              }}
              onMouseUp={() => handleApplyPrice(sliderMin, sliderMax)}
              onTouchEnd={() => handleApplyPrice(sliderMin, sliderMax)}
              className="w-full accent-primary-600 cursor-pointer"
            />
            <input
              type="range"
              min={0}
              max={MAX_SLIDER_PRICE}
              step={100}
              value={sliderMax}
              aria-label="Maximum price slider"
              onChange={(e) => {
                const v = Math.max(Number(e.target.value), sliderMin + 100);
                setSliderMax(v);
              }}
              onMouseUp={() => handleApplyPrice(sliderMin, sliderMax)}
              onTouchEnd={() => handleApplyPrice(sliderMin, sliderMax)}
              className="w-full accent-primary-600 cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              value={sliderMin}
              onChange={(e) => setSliderMin(Math.max(0, Number(e.target.value) || 0))}
              placeholder="Min"
              className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg focus:border-primary-600 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              value={sliderMax}
              onChange={(e) => setSliderMax(Math.max(0, Number(e.target.value) || 0))}
              placeholder="Max"
              className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg focus:border-primary-600 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => handleApplyPrice(sliderMin, sliderMax)}
            className="w-full py-1.5 rounded-lg bg-gray-900 hover:bg-primary-600 text-white text-xs font-semibold transition"
          >
            Apply Price
          </button>
        </div>
      </FilterCard>

      {/* 3. Size (Multi-select from real DB variants) */}
      {facets.sizes?.length > 0 && (
        <FilterCard
          title="Size"
          open={openSections.size}
          onToggle={() => setOpenSections((s) => ({ ...s, size: !s.size }))}
        >
          <div className="flex flex-wrap gap-1.5">
            {facets.sizes.map((sz) => {
              const active = selectedSizes.some((x) => x.toLowerCase() === sz.value.toLowerCase());
              return (
                <button
                  key={sz.value}
                  type="button"
                  onClick={() => toggleCsvParam('size', sz.value, selectedSizes)}
                  title={sz.inStock ? sz.value : `${sz.value} (Out of stock)`}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                    active
                      ? 'bg-primary-600 text-white border-primary-600'
                      : sz.inStock
                      ? 'bg-white text-gray-700 border-gray-300 hover:border-primary-500'
                      : 'bg-gray-50 text-gray-400 border-dashed border-gray-300'
                  }`}
                >
                  {sz.value}
                </button>
              );
            })}
          </div>
        </FilterCard>
      )}

      {/* 4. Color (Multi-select from real DB variants) */}
      {facets.colors?.length > 0 && (
        <FilterCard
          title="Color"
          open={openSections.color}
          onToggle={() => setOpenSections((s) => ({ ...s, color: !s.color }))}
        >
          <div className="flex flex-wrap gap-1.5">
            {facets.colors.map((clr) => {
              const active = selectedColors.some(
                (x) => x.toLowerCase() === clr.value.toLowerCase()
              );
              return (
                <button
                  key={clr.value}
                  type="button"
                  onClick={() => toggleCsvParam('color', clr.value, selectedColors)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                    active
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-gray-600'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-gray-300 shrink-0"
                    style={{ backgroundColor: getColorHex(clr.value) }}
                  />
                  <span>{clr.value}</span>
                </button>
              );
            })}
          </div>
        </FilterCard>
      )}

      {/* 5. Categories */}
      {categories.length > 0 && (
        <FilterCard
          title="Product Categories"
          open={openSections.category}
          onToggle={() => setOpenSections((s) => ({ ...s, category: !s.category }))}
        >
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-xs text-gray-700">
            {categories.map((cat) => {
              const idStr = String(cat.id);
              const checked = selectedCategoryIds.includes(idStr);
              return (
                <label
                  key={cat.id}
                  className="flex items-center justify-between gap-2 cursor-pointer hover:text-primary-600"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCsvParam('category', idStr, selectedCategoryIds)}
                      className="rounded text-primary-600 focus:ring-primary-500"
                    />
                    <span className="truncate">{cat.name}</span>
                  </span>
                  <span className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded-full shrink-0">
                    {cat.productCount || 0}
                  </span>
                </label>
              );
            })}
          </div>
        </FilterCard>
      )}

      {/* 6. Availability */}
      <FilterCard
        title="Availability"
        open={openSections.availability}
        onToggle={() => setOpenSections((s) => ({ ...s, availability: !s.availability }))}
      >
        <div className="space-y-2 text-xs text-gray-700">
          <label className="flex items-center gap-2.5 cursor-pointer hover:text-primary-600">
            <input
              type="checkbox"
              checked={inStockParam === 'true'}
              onChange={(e) =>
                updateParams((p) => {
                  if (e.target.checked) p.set('inStock', 'true');
                  else p.delete('inStock');
                })
              }
              className="rounded text-primary-600 focus:ring-primary-500"
            />
            <span>In Stock Only</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer hover:text-primary-600">
            <input
              type="checkbox"
              checked={inStockParam === 'false'}
              onChange={(e) =>
                updateParams((p) => {
                  if (e.target.checked) p.set('inStock', 'false');
                  else p.delete('inStock');
                })
              }
              className="rounded text-primary-600 focus:ring-primary-500"
            />
            <span>Out of Stock</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer hover:text-primary-600">
            <input
              type="checkbox"
              checked={inStockParam === 'preorder'}
              onChange={(e) =>
                updateParams((p) => {
                  if (e.target.checked) p.set('inStock', 'preorder');
                  else p.delete('inStock');
                })
              }
              className="rounded text-primary-600 focus:ring-primary-500"
            />
            <span>Pre-Order</span>
          </label>
        </div>
      </FilterCard>
    </div>
  );

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
      <div className="container-page max-w-7xl pt-6">
        {/* Breadcrumb & Retail Page Header */}
        <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <nav className="flex items-center gap-1.5 text-xs text-gray-500">
            <Link to="/shop/retail" className="hover:text-primary-600">
              Home
            </Link>
            <ChevronRight size={12} />
            <span className="text-gray-900 font-medium">Retail Shop</span>
            {searchQuery && (
              <>
                <ChevronRight size={12} />
                <span className="text-primary-600 font-medium truncate">
                  Search: &ldquo;{searchQuery}&rdquo;
                </span>
              </>
            )}
          </nav>
          <h1 className="text-lg sm:text-xl font-black text-gray-900 tracking-tight">
            {searchQuery ? `Retail Search: "${searchQuery}"` : 'Retail Shop All'}
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT SIDEBAR (Desktop) */}
          <aside className="hidden lg:block lg:col-span-3">{renderSidebarContent()}</aside>

          {/* RIGHT CONTENT AREA */}
          <main className="lg:col-span-9 space-y-5">
            {/* Top Sort + Search Bar */}
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-800 hover:border-primary-600"
                >
                  <SlidersHorizontal size={13} />
                  Filters
                  {activeFilterCount > 0 && (
                    <span className="bg-primary-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <label htmlFor="shop-sort-select" className="text-xs font-medium text-gray-600">
                    Sort By :
                  </label>
                  <select
                    id="shop-sort-select"
                    value={sortByParam}
                    onChange={(e) =>
                      updateParams((p) => {
                        if (e.target.value && e.target.value !== 'default') {
                          p.set('sortBy', e.target.value);
                        } else {
                          p.delete('sortBy');
                        }
                      })
                    }
                    className="text-xs font-medium text-gray-800 border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white focus:border-primary-600 focus:outline-none cursor-pointer"
                  >
                    <option value="default">Default Sorting</option>
                    <option value="newest">Newest Arrivals</option>
                    <option value="best_selling">Best Selling</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="name_asc">Name: A to Z</option>
                  </select>
                </div>
              </div>

              {/* Search Query Box */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateParams((p) => {
                    const q = localSearch.trim();
                    if (q) p.set('search', q);
                    else p.delete('search');
                  });
                }}
                className="flex items-center gap-1.5 w-full sm:w-auto"
              >
                <div className="relative flex-1 sm:w-56">
                  <Search
                    size={14}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    value={localSearch}
                    onChange={(e) => setLocalSearch(e.target.value)}
                    placeholder="Filter by keyword..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:border-primary-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold transition"
                >
                  Go
                </button>
              </form>
            </div>

            {/* Active Filter Chips */}
            {(searchQuery || activeFilterCount > 0) && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {searchQuery && (
                  <span className="inline-flex items-center gap-1.5 bg-white border border-gray-200 px-2.5 py-1 rounded-full font-medium text-gray-800">
                    Search: &ldquo;{searchQuery}&rdquo;
                    <button
                      type="button"
                      onClick={() => updateParams((p) => p.delete('search'))}
                      aria-label="Clear search query"
                      className="text-gray-400 hover:text-primary-600"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {selectedSizes.map((sz) => (
                  <span
                    key={sz}
                    className="inline-flex items-center gap-1 bg-primary-50 text-primary-700 px-2.5 py-1 rounded-full font-medium"
                  >
                    Size: {sz}
                    <button
                      type="button"
                      onClick={() => toggleCsvParam('size', sz, selectedSizes)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
                {selectedColors.map((clr) => (
                  <span
                    key={clr}
                    className="inline-flex items-center gap-1 bg-gray-900 text-white px-2.5 py-1 rounded-full font-medium"
                  >
                    Color: {clr}
                    <button
                      type="button"
                      onClick={() => toggleCsvParam('color', clr, selectedColors)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
                {(searchQuery || activeFilterCount > 0) && (
                  <button
                    type="button"
                    onClick={handleClearEverything}
                    className="text-xs font-semibold text-primary-600 hover:underline ml-1"
                  >
                    Reset all
                  </button>
                )}
              </div>
            )}

            {/* Product Grid + Search Results Sections */}
            <SearchResultsSections
              isSearchMode={Boolean(searchQuery.trim())}
              searchQuery={searchQuery.trim()}
              loading={loading}
              error={error}
              products={products}
              totalProducts={totalProducts}
              totalPages={totalPages}
              currentPage={currentPage}
              startIdx={startIdx}
              endIdx={endIdx}
              onPageChange={(pg) =>
                updateParams((p) => p.set('page', String(pg)), { resetPage: false })
              }
              onClearAll={handleClearEverything}
              remainingProducts={remainingProducts}
              remainingTotal={remainingTotal}
              remainingPage={remainingPage}
              remainingTotalPages={remainingTotalPages}
              loadingMoreRemaining={loadingMoreRemaining}
              onLoadMoreRemaining={handleLoadMoreRemaining}
              renderCard={(product) => <RetailProductCard key={product.id} product={product} />}
              itemLabel="Products"
              remainingHeading="Explore All Other Products"
            />
          </main>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[85vw] bg-[#F8FAFC] h-full overflow-y-auto p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-200">
              <h2 className="text-sm font-bold text-gray-900">Filter Products</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-200"
              >
                <X size={18} />
              </button>
            </div>
            {renderSidebarContent()}
          </div>
        </div>
      )}
    </div>
  );
}
