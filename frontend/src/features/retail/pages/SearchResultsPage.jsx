// frontend/src/features/retail/pages/SearchResultsPage.jsx
// Dedicated Search Results Page (/search?q=...) with URL sync, sorting, filtering, and pagination.
// Respects Retail & Wholesale permissions and pricing.

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, SlidersHorizontal, ChevronDown, X } from 'lucide-react';
import * as retailService from '../services/retailService.js';
import * as wholesaleService from '../../wholesale/services/wholesaleService.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import RetailProductCard from '../components/RetailProductCard.jsx';
import WholesaleProductCard from '../../wholesale/components/WholesaleProductCard.jsx';
import ProductGrid from '../../products/components/ProductGrid.jsx';
import ProductPagination from '../../products/components/ProductPagination.jsx';

const SIZES = ['S', 'M', 'L', 'XL', 'XXL', '0-6M', '6-12M', '1-2Y', '2-3Y', '3-4Y'];
const COLORS = ['Black', 'White', 'Red', 'Blue', 'Navy', 'Pink', 'Cream Gold', 'Soft Blue'];

export default function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isWholesale } = useAuth();

  const urlQuery = searchParams.get('q') || '';
  const [inputQuery, setInputQuery] = useState(urlQuery);

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);

  const [sort, setSort] = useState('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setInputQuery(urlQuery);
    setCurrentPage(1);
  }, [urlQuery]);

  useEffect(() => {
    document.title = urlQuery
      ? `Search: ${urlQuery} | ClothMart`
      : 'Search Products | ClothMart';
  }, [urlQuery]);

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

  const fetchResults = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = {
        sort,
        page: currentPage,
        limit: 20,
      };
      if (urlQuery.trim()) params.search = urlQuery.trim();
      if (selectedCategoryId) params.categoryId = selectedCategoryId;
      if (selectedSize) params.size = selectedSize;
      if (selectedColor) params.color = selectedColor;
      if (minPrice) params.minPrice = minPrice;
      if (maxPrice) params.maxPrice = maxPrice;

      const res = isWholesale
        ? await wholesaleService.getWholesaleProducts(params)
        : await retailService.getRetailProducts(params);

      const data = res.data || {};
      setProducts(data.products || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotalProducts(data.pagination?.total || (data.products || []).length);
    } catch (err) {
      setProducts([]);
      setTotalPages(1);
      setTotalProducts(0);
      setError(err.response?.data?.message || 'Unable to load search results. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [
    urlQuery,
    isWholesale,
    sort,
    currentPage,
    selectedCategoryId,
    selectedSize,
    selectedColor,
    minPrice,
    maxPrice,
  ]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputQuery.trim();
    if (trimmed) {
      setSearchParams({ q: trimmed });
    } else {
      setSearchParams({});
    }
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSelectedCategoryId('');
    setSelectedSize('');
    setSelectedColor('');
    setMinPrice('');
    setMaxPrice('');
    setSort('newest');
    setCurrentPage(1);
  };

  const activeFilterCount = [
    selectedCategoryId,
    selectedSize,
    selectedColor,
    minPrice,
    maxPrice,
  ].filter(Boolean).length;

  return (
    <div className="bg-white min-h-screen pb-16">
      <div className="container-page max-w-7xl pt-8">
        {/* Search Header & Bar */}
        <div className="max-w-2xl mx-auto text-center mb-8">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
            {urlQuery ? `Search results for "${urlQuery}"` : 'Search ClothMart'}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            {loading
              ? 'Searching catalogue...'
              : `${totalProducts} matching ${totalProducts === 1 ? 'product' : 'products'} found`}
          </p>

          <form onSubmit={handleSearchSubmit} className="mt-4 flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                placeholder="Search products, categories, or styles..."
                className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-300 rounded-xl focus:outline-none focus:border-primary-600"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs sm:text-sm font-bold transition"
            >
              Search
            </button>
          </form>
        </div>

        {/* Sort & Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <label
              htmlFor="search-sort"
              className="text-xs font-semibold uppercase tracking-wider text-gray-700"
            >
              Sort By
            </label>
            <div className="relative">
              <select
                id="search-sort"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setCurrentPage(1);
                }}
                className="appearance-none bg-transparent pr-6 pl-2 py-1 text-xs font-medium text-gray-800 border border-gray-200 rounded-md focus:border-primary-600 focus:outline-none cursor-pointer"
              >
                <option value="newest">Newest Arrivals</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="name_asc">Name: A to Z</option>
              </select>
              <ChevronDown
                size={13}
                className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-500"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-800 hover:text-primary-600 transition"
          >
            <SlidersHorizontal size={13} />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="bg-primary-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                {activeFilterCount}
              </span>
            )}
            <ChevronDown
              size={13}
              className={`transition-transform ${filtersOpen ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {/* Collapsible Filter Panel */}
        {filtersOpen && (
          <div className="mb-6 p-4 sm:p-5 bg-gray-50 border border-gray-200 rounded-xl space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">
                  Category
                </label>
                <select
                  value={selectedCategoryId}
                  onChange={(e) => {
                    setSelectedCategoryId(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:border-primary-600 focus:outline-none"
                >
                  <option value="">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">
                  Size
                </label>
                <select
                  value={selectedSize}
                  onChange={(e) => {
                    setSelectedSize(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:border-primary-600 focus:outline-none"
                >
                  <option value="">All Sizes</option>
                  {SIZES.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">
                  Color
                </label>
                <select
                  value={selectedColor}
                  onChange={(e) => {
                    setSelectedColor(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:border-primary-600 focus:outline-none"
                >
                  <option value="">All Colors</option>
                  {COLORS.map((clr) => (
                    <option key={clr} value={clr}>
                      {clr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold uppercase text-gray-600 block mb-1">
                  Price Range (৳)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Min"
                    value={minPrice}
                    onChange={(e) => {
                      setMinPrice(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:border-primary-600 focus:outline-none"
                  />
                  <input
                    type="number"
                    placeholder="Max"
                    value={maxPrice}
                    onChange={(e) => {
                      setMaxPrice(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:border-primary-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {activeFilterCount > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:text-primary-700"
                >
                  <X size={13} /> Clear Filters
                </button>
              </div>
            )}
          </div>
        )}

        {error ? (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-6 text-center text-sm font-medium">
            {error}
          </div>
        ) : (
          <>
            <ProductGrid
              products={products}
              loading={loading}
              onResetFilters={() => {
                handleResetFilters();
                setSearchParams({});
              }}
              renderItem={(product) =>
                isWholesale ? (
                  <WholesaleProductCard key={product.id} product={product} />
                ) : (
                  <RetailProductCard key={product.id} product={product} />
                )
              }
            />

            {!loading && products.length === 0 && (
              <div className="text-center mt-4">
                <Link
                  to={isWholesale ? '/shop/wholesale' : '/shop/retail'}
                  className="text-xs font-semibold text-primary-600 hover:underline"
                >
                  Browse all products instead
                </Link>
              </div>
            )}

            <ProductPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={(p) => setCurrentPage(p)}
            />
          </>
        )}
      </div>
    </div>
  );
}
