// frontend/src/features/wholesale/pages/WholesaleShopAllPage.jsx
// Dedicated Wholesale Shop All Page (/wholesale/shop) exclusively for approved Wholesale buyers & Admin preview.
// Uses wholesale-only APIs (/api/products/wholesale, /api/wholesale/categories), wholesale pricing, and MOQ controls.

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
  Building2,
  ShoppingCart,
} from 'lucide-react';
import * as wholesaleService from '../services/wholesaleService.js';
import WholesaleProductCard from '../components/WholesaleProductCard.jsx';
import SearchResultsSections from '../../products/components/SearchResultsSections.jsx';
import { useCart } from '../../../context/CartContext.jsx';
import { formatPrice } from '../../../utils/formatters.js';

const MAX_SLIDER_PRICE = 10000;
const PAGE_LIMIT = 12;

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
          <div className="mt-1 h-0.5 w-8 bg-indigo-600 rounded-full" />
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

export default function WholesaleShopAllPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { wholesaleTotalItems, wholesaleTotalAmount } = useCart();

  const searchQuery = searchParams.get('search') || '';
  const selectedCategoryIds = parseCsv(
    searchParams.get('category') || searchParams.get('categoryId')
  );
  const selectedSizes = parseCsv(searchParams.get('size'));
  const selectedColors = parseCsv(searchParams.get('color'));
  const minPriceParam = searchParams.get('minPrice') || '';
  const maxPriceParam = searchParams.get('maxPrice') || '';
  const inStockParam = searchParams.get('inStock') || '';
  const newArrivalParam = searchParams.get('newArrival') === 'true';
  const bestSellerParam = searchParams.get('bestSeller') === 'true';
  const onSaleParam = searchParams.get('onSale') === 'true';
  const featuredParam = searchParams.get('featured') === 'true';
  const sortByParam = searchParams.get('sortBy') || 'newest';
  const currentPage = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);

  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [sliderMin, setSliderMin] = useState(minPriceParam ? Number(minPriceParam) : 0);
  const [sliderMax, setSliderMax] = useState(
    maxPriceParam ? Number(maxPriceParam) : MAX_SLIDER_PRICE
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [openSections, setOpenSections] = useState({
    flag: true,
    category: true,
    price: true,
    size: true,
    color: true,
    availability: true,
  });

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
      ? `Wholesale Search: ${searchQuery} | ClothMart B2B`
      : 'Wholesale Shop All | ClothMart B2B';
  }, [searchQuery]);

  useEffect(() => {
    wholesaleService
      .getWholesaleCategories()
      .then((res) => {
        setCategories(res.data || []);
      })
      .catch(() => {});
  }, []);

  const updateParams = useCallback(
    (mutator, { resetPage = true } = {}) => {
      const next = new URLSearchParams(searchParams);
      mutator(next);
      if (resetPage) next.delete('page');
      setSearchParams(next);
    },
    [searchParams, setSearchParams]
  );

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

      const res = await wholesaleService.getWholesaleProducts(params);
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
      setError(
        err.response?.data?.message || 'Unable to load wholesale products. Please try again.'
      );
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

      const res = await wholesaleService.getWholesaleProducts(params);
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
  const selectedCategoryHasNoProducts =
    selectedCategoryIds.length === 1 &&
    categories.some(
      (category) =>
        String(category.id) === selectedCategoryIds[0] && Number(category.productCount) === 0
    );

  const renderSidebarContent = () => (
    <div className="space-y-4">
      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={() => setSearchParams(searchQuery ? { search: searchQuery } : {})}
          className="w-full py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition border border-indigo-200"
        >
          <RotateCcw size={13} /> Clear Filters ({activeFilterCount})
        </button>
      )}

      {/* Product Flag */}
      <FilterCard
        title="Product Flag"
        open={openSections.flag}
        onToggle={() => setOpenSections((s) => ({ ...s, flag: !s.flag }))}
      >
        <div className="space-y-2 text-xs text-gray-700">
          {[
            ['bestSeller', 'Best Selling', bestSellerParam],
            ['newArrival', 'New Arrival', newArrivalParam],
            ['onSale', 'Bulk Offers / Discount', onSaleParam],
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

      {categories.length > 0 && (
        <FilterCard
          title="Wholesale Categories"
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
                  className="flex items-center justify-between gap-2 cursor-pointer hover:text-indigo-600"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCsvParam('category', idStr, selectedCategoryIds)}
                      className="rounded text-indigo-600 focus:ring-indigo-500"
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

      <FilterCard
        title="Wholesale Price Range"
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
              onChange={(e) => setSliderMin(Math.min(Number(e.target.value), sliderMax - 100))}
              onMouseUp={() => handleApplyPrice(sliderMin, sliderMax)}
              className="w-full accent-indigo-600 cursor-pointer"
            />
            <input
              type="range"
              min={0}
              max={MAX_SLIDER_PRICE}
              step={100}
              value={sliderMax}
              onChange={(e) => setSliderMax(Math.max(Number(e.target.value), sliderMin + 100))}
              onMouseUp={() => handleApplyPrice(sliderMin, sliderMax)}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              value={sliderMin}
              onChange={(e) => setSliderMin(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
            />
            <input
              type="number"
              min={0}
              value={sliderMax}
              onChange={(e) => setSliderMax(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-lg"
            />
          </div>
          <button
            type="button"
            onClick={() => handleApplyPrice(sliderMin, sliderMax)}
            className="w-full py-1.5 rounded-lg bg-gray-900 hover:bg-indigo-600 text-white text-xs font-semibold transition"
          >
            Apply Price
          </button>
        </div>
      </FilterCard>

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
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-indigo-500'
                  }`}
                >
                  {sz.value}
                </button>
              );
            })}
          </div>
        </FilterCard>
      )}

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
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition ${
                    active
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-white text-gray-700 border-gray-300 hover:border-gray-600'
                  }`}
                >
                  {clr.value}
                </button>
              );
            })}
          </div>
        </FilterCard>
      )}

      <FilterCard
        title="Availability"
        open={openSections.availability}
        onToggle={() => setOpenSections((s) => ({ ...s, availability: !s.availability }))}
      >
        <div className="space-y-2 text-xs text-gray-700">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockParam === 'true'}
              onChange={(e) =>
                updateParams((p) => {
                  if (e.target.checked) p.set('inStock', 'true');
                  else p.delete('inStock');
                })
              }
              className="rounded text-indigo-600"
            />
            <span>In Stock (MOQ Ready)</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockParam === 'false'}
              onChange={(e) =>
                updateParams((p) => {
                  if (e.target.checked) p.set('inStock', 'false');
                  else p.delete('inStock');
                })
              }
              className="rounded text-indigo-600"
            />
            <span>Out of Stock</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockParam === 'preorder'}
              onChange={(e) =>
                updateParams((p) => {
                  if (e.target.checked) p.set('inStock', 'preorder');
                  else p.delete('inStock');
                })
              }
              className="rounded text-indigo-600"
            />
            <span>Pre-Order</span>
          </label>
        </div>
      </FilterCard>
    </div>
  );

  return (
    <div className="bg-gray-50 min-h-screen pb-16">
      {/* Dedicated Wholesale B2B Header */}
      <div className="bg-gradient-to-r from-gray-900 via-primary-950 to-gray-900 text-white py-7 px-4 border-b border-gray-800">
        <div className="container-page max-w-7xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-300 mb-1">
              <Building2 size={13} /> ClothMart B2B Wholesale Portal
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {searchQuery ? `Wholesale Search: "${searchQuery}"` : 'Wholesale Shop All'}
            </h1>
            <nav className="mt-1 flex items-center gap-1.5 text-xs text-gray-300">
              <Link to="/shop/wholesale" className="hover:text-white">
                Wholesale Portal
              </Link>
              <ChevronRight size={12} />
              <span className="text-white font-semibold">Shop All Lots</span>
            </nav>
          </div>

          <Link
            to="/cart"
            className="inline-flex items-center gap-2.5 bg-white/10 hover:bg-white/20 px-4 py-2.5 rounded-xl border border-white/20 text-xs font-semibold self-start sm:self-auto"
          >
            <ShoppingCart size={16} className="text-indigo-300" />
            <span>
              Wholesale Cart: <strong>{wholesaleTotalItems} units</strong> (
              {formatPrice(wholesaleTotalAmount)})
            </span>
          </Link>
        </div>
      </div>

      <div className="container-page max-w-7xl pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="hidden lg:block lg:col-span-3">{renderSidebarContent()}</aside>

          <main className="lg:col-span-9 space-y-5">
            <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-800"
                >
                  <SlidersHorizontal size={13} /> Filters
                  {activeFilterCount > 0 && (
                    <span className="bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <label htmlFor="wholesale-sort" className="text-xs font-medium text-gray-600">
                    Sort By :
                  </label>
                  <select
                    id="wholesale-sort"
                    value={sortByParam}
                    onChange={(e) =>
                      updateParams((p) => {
                        if (e.target.value && e.target.value !== 'newest') {
                          p.set('sortBy', e.target.value);
                        } else {
                          p.delete('sortBy');
                        }
                      })
                    }
                    className="text-xs font-medium text-gray-800 border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white"
                  >
                    <option value="newest">Newest Lots</option>
                    <option value="price_asc">Wholesale Price: Low to High</option>
                    <option value="price_desc">Wholesale Price: High to Low</option>
                    <option value="name_asc">Name: A to Z</option>
                  </select>
                </div>
              </div>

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
                    placeholder="Search wholesale lots..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-indigo-600 text-white text-xs font-semibold transition"
                >
                  Search
                </button>
              </form>
            </div>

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
              renderCard={(product) => <WholesaleProductCard key={product.id} product={product} />}
              itemLabel="Wholesale Lots"
              remainingHeading="Explore All Other Wholesale Lots"
              emptyMessage={selectedCategoryHasNoProducts ? 'No products available in this category yet.' : ''}
            />
          </main>
        </div>
      </div>

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[85vw] bg-gray-50 h-full overflow-y-auto p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-gray-200">
              <h2 className="text-sm font-bold text-gray-900">Wholesale Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 rounded-lg text-gray-500"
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
