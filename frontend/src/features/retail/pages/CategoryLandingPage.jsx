// frontend/src/features/retail/pages/CategoryLandingPage.jsx
// Dynamic Category Landing Page (/category/:slug) inspired by YUSHA's category experience:
// Centered Title & Description (with Read More) -> Responsive Admin-Uploaded Banner ->
// Sort & Collapsible Filters Bar -> 5-Column Product Grid (Retail or Authorized Wholesale).

import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ChevronDown,
  SlidersHorizontal,
  X,
  AlertCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import * as retailService from '../services/retailService.js';
import * as wholesaleService from '../../wholesale/services/wholesaleService.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import RetailProductCard from '../components/RetailProductCard.jsx';
import WholesaleProductCard from '../../wholesale/components/WholesaleProductCard.jsx';
import ProductGrid from '../../products/components/ProductGrid.jsx';
import ProductPagination from '../../products/components/ProductPagination.jsx';
import Loader from '../../../components/common/Loader.jsx';
import Button from '../../../components/common/Button.jsx';

const SIZES = ['S', 'M', 'L', 'XL', 'XXL', '0-6M', '6-12M', '1-2Y', '2-3Y', '3-4Y'];
const COLORS = ['Black', 'White', 'Red', 'Blue', 'Navy', 'Pink', 'Cream Gold', 'Soft Blue'];

export default function CategoryLandingPage() {
  const { slug } = useParams();
  const { isWholesale } = useAuth();

  // Hydrate immediately from SWR cache when navigating to a previously visited/prefetched category
  const [category, setCategory] = useState(() => (slug ? retailService.getCachedCategoryBySlug(slug)?.data || null : null));
  const [catLoading, setCatLoading] = useState(() => !(slug && retailService.getCachedCategoryBySlug(slug)?.data));
  const [catError, setCatError] = useState('');

  const [descExpanded, setDescExpanded] = useState(false);

  // Product query state (hydrate immediately from cached first page if available)
  const [products, setProducts] = useState(() => {
    const cachedCat = slug ? retailService.getCachedCategoryBySlug(slug)?.data : null;
    if (!cachedCat?.id || isWholesale) return [];
    const cachedProds = retailService.getCachedRetailProducts({
      categoryId: cachedCat.id,
      sort: 'newest',
      page: 1,
      limit: 20,
    });
    return cachedProds?.data?.products || [];
  });
  const [prodLoading, setProdLoading] = useState(() => {
    const cachedCat = slug ? retailService.getCachedCategoryBySlug(slug)?.data : null;
    if (!cachedCat?.id || isWholesale) return true;
    const cachedProds = retailService.getCachedRetailProducts({
      categoryId: cachedCat.id,
      sort: 'newest',
      page: 1,
      limit: 20,
    });
    return !(cachedProds?.data?.products?.length > 0);
  });
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);

  const [sort, setSort] = useState('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  // Load category metadata by slug (render cached immediately, revalidate in background)
  useEffect(() => {
    let active = true;
    const cachedCat = slug ? retailService.getCachedCategoryBySlug(slug)?.data || null : null;
    async function loadCategory() {
      try {
        if (cachedCat) {
          setCategory(cachedCat);
          setCatLoading(false);
          if (!isWholesale) {
            const cachedProds = retailService.getCachedRetailProducts({
              categoryId: cachedCat.id,
              sort: 'newest',
              page: 1,
              limit: 20,
            });
            if (cachedProds?.data?.products) {
              setProducts(cachedProds.data.products);
              setTotalPages(cachedProds.data.pagination?.totalPages || 1);
              setTotalProducts(cachedProds.data.pagination?.total || cachedProds.data.products.length);
              setProdLoading(false);
            }
          }
        } else {
          setCatLoading(true);
          setProducts([]);
          setProdLoading(true);
        }
        setCatError('');
        setDescExpanded(false);
        setCurrentPage(1);
        setSearch('');
        setSelectedSize('');
        setSelectedColor('');
        setMinPrice('');
        setMaxPrice('');
        setFiltersOpen(false);

        const res = await retailService.getCategoryBySlug(slug);
        if (!active) return;
        setCategory(res.data);
      } catch (err) {
        if (!active) return;
        if (!cachedCat) {
          setCategory(null);
          setCatError(
            err.response?.data?.message || 'This category could not be found or is currently disabled.'
          );
        }
      } finally {
        if (active) setCatLoading(false);
      }
    }
    if (slug) loadCategory();
    return () => {
      active = false;
    };
  }, [slug, isWholesale]);

  // Dynamic SEO title & meta description
  useEffect(() => {
    if (!category) return;
    const prevTitle = document.title;
    document.title = category.seoTitle || `${category.heading || category.name} | ClothMart`;

    let metaDesc = document.querySelector('meta[name="description"]');
    const createdMeta = !metaDesc;
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    const prevDesc = metaDesc.getAttribute('content') || '';
    metaDesc.setAttribute(
      'content',
      category.seoDescription || category.description || `Shop ${category.name} at ClothMart.`
    );

    return () => {
      document.title = prevTitle;
      if (createdMeta && metaDesc.parentNode) {
        metaDesc.parentNode.removeChild(metaDesc);
      } else if (metaDesc) {
        metaDesc.setAttribute('content', prevDesc);
      }
    };
  }, [category]);

  // Fetch products strictly scoped to this category
  const fetchProducts = useCallback(async () => {
    if (!category?.id) return;
    const params = {
      categoryId: category.id,
      sort,
      page: currentPage,
      limit: 20,
    };
    if (search.trim()) params.search = search.trim();
    if (selectedSize) params.size = selectedSize;
    if (selectedColor) params.color = selectedColor;
    if (minPrice) params.minPrice = minPrice;
    if (maxPrice) params.maxPrice = maxPrice;

    try {
      if (!isWholesale) {
        const cached = retailService.getCachedRetailProducts(params);
        if (cached?.data?.products) {
          setProducts(cached.data.products);
          setTotalPages(cached.data.pagination?.totalPages || 1);
          setTotalProducts(cached.data.pagination?.total || cached.data.products.length);
          setProdLoading(false);
        } else {
          setProdLoading(true);
        }
      } else {
        setProdLoading(true);
      }

      const res = isWholesale
        ? await wholesaleService.getWholesaleProducts(params)
        : await retailService.getRetailProducts(params);

      const data = res.data || {};
      setProducts(data.products || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotalProducts(data.pagination?.total || (data.products || []).length);
    } catch {
      setProducts([]);
      setTotalPages(1);
      setTotalProducts(0);
    } finally {
      setProdLoading(false);
    }
  }, [category?.id, isWholesale, sort, currentPage, search, selectedSize, selectedColor, minPrice, maxPrice]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleResetFilters = () => {
    setSearch('');
    setSelectedSize('');
    setSelectedColor('');
    setMinPrice('');
    setMaxPrice('');
    setSort('newest');
    setCurrentPage(1);
  };

  if (catLoading) {
    return (
      <div className="bg-gray-50 min-h-screen py-8" aria-busy="true" aria-label="Loading category collection">
        <div className="container-page space-y-6 animate-pulse">
          <div className="h-7 w-56 bg-gray-200 rounded-lg" />
          <div className="h-4 w-80 max-w-full bg-gray-200 rounded" />
          <div className="h-44 sm:h-56 w-full bg-gray-200 rounded-2xl" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2.5">
                <div className="aspect-[3/4] w-full bg-gray-200 rounded-lg" />
                <div className="h-3.5 w-3/4 bg-gray-200 rounded" />
                <div className="h-3.5 w-1/3 bg-gray-200 rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (catError || !category) {
    return (
      <div className="bg-gray-50 min-h-[70vh] flex items-center justify-center py-16 px-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-8 max-w-md w-full text-center shadow-sm">
          <AlertCircle size={40} className="mx-auto text-primary-600 mb-3" />
          <h1 className="text-xl font-bold text-gray-900 mb-2">Category Not Found</h1>
          <p className="text-sm text-gray-500 mb-6">
            {catError || 'The requested category is unavailable or has been disabled.'}
          </p>
          <Link to={isWholesale ? '/shop/wholesale' : '/shop/retail'}>
            <Button variant="primary">
              Back to {isWholesale ? 'Wholesale Portal' : 'Retail Store'}
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const displayHeading = category.heading || category.name;
  const descriptionText = category.description || '';
  const isLongDescription = descriptionText.length > 190;
  const shownDescription =
    isLongDescription && !descExpanded
      ? `${descriptionText.slice(0, 190).trim()}...`
      : descriptionText;

  const desktopBanner = category.bannerUrl || category.mobileBannerUrl || '';
  const mobileBanner = category.mobileBannerUrl || category.bannerUrl || '';
  const activeFilterCount = [search, selectedSize, selectedColor, minPrice, maxPrice].filter(Boolean).length;

  return (
    <div className="bg-white min-h-screen pb-16">
      <div className="container-page max-w-7xl pt-7 sm:pt-9">
        {/* ── Centered Category Title & Description (Reference Top Section) ── */}
        <header className="text-center max-w-3xl mx-auto mb-6 sm:mb-8 px-2">
          <h1 className="text-sm sm:text-base font-semibold uppercase tracking-[0.2em] text-gray-800">
            {displayHeading}
          </h1>

          {category.showDescription !== false && descriptionText && (
            <div className="mt-3">
              <p className="text-xs sm:text-sm text-gray-500 leading-relaxed whitespace-pre-line">
                {shownDescription}
              </p>
              {isLongDescription && (
                <button
                  type="button"
                  onClick={() => setDescExpanded((v) => !v)}
                  className="mt-1.5 inline-block text-xs font-semibold uppercase tracking-wider text-primary-600 hover:text-primary-700 underline underline-offset-4"
                >
                  {descExpanded ? 'Read Less' : 'Read More'}
                </button>
              )}
            </div>
          )}

          {category.subtitle && (
            <p className="mt-2 text-xs font-bold uppercase tracking-wider text-primary-600">
              {category.subtitle}
            </p>
          )}

          {category.children?.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {category.children.map((child) => (
                <Link
                  key={child.id}
                  to={`/category/${child.slug}`}
                  className="px-3 py-1 rounded-full text-xs font-medium bg-gray-100 hover:bg-primary-50 text-gray-700 hover:text-primary-700 border border-gray-200 transition"
                >
                  {child.name} ({child.productCount})
                </Link>
              ))}
            </div>
          )}
        </header>

        {/* ── Responsive Category Banner ── */}
        {category.showBanner !== false && (
          <section className="mb-7 sm:mb-9">
            {desktopBanner ? (
              <div className="rounded-xl overflow-hidden shadow-sm border border-gray-100 bg-gray-50">
                <img
                  src={desktopBanner}
                  alt={category.bannerAlt || `${category.name} banner`}
                  className="hidden md:block w-full max-h-[380px] object-cover object-center"
                />
                <img
                  src={mobileBanner}
                  alt={category.bannerAlt || `${category.name} banner`}
                  className="block md:hidden w-full max-h-[260px] object-cover object-center"
                />
              </div>
            ) : (
              <div className="rounded-xl bg-gradient-to-r from-primary-700 via-primary-600 to-accent-600 text-white px-6 py-10 sm:py-14 text-center shadow-sm">
                <div className="inline-flex items-center gap-1.5 bg-white/15 px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider mb-3">
                  <Sparkles size={13} /> ClothMart Curated Collection
                </div>
                <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-wide">
                  {displayHeading}
                </h2>
                {category.subtitle && (
                  <p className="mt-2 text-xs sm:text-sm text-white/90 font-medium">
                    {category.subtitle}
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        {/* ── Sort & Filters Control Bar (Matches Reference Layout) ── */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <label htmlFor="category-sort" className="text-xs font-semibold uppercase tracking-wider text-gray-700">
              Sort By
            </label>
            <div className="relative">
              <select
                id="category-sort"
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
            <span className="text-xs text-gray-400 hidden sm:inline ml-2">
              {totalProducts} {totalProducts === 1 ? 'item' : 'items'}
            </span>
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
                  Search in {category.name}
                </label>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="Product name..."
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-gray-300 bg-white focus:border-primary-600 focus:outline-none"
                  />
                </div>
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

        {/* ── Category Products Grid ── */}
        <ProductGrid
          products={products}
          loading={prodLoading}
          onResetFilters={handleResetFilters}
          renderItem={(product) =>
            isWholesale ? (
              <WholesaleProductCard key={product.id} product={product} />
            ) : (
              <RetailProductCard key={product.id} product={product} />
            )
          }
        />

        <ProductPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={(p) => setCurrentPage(p)}
        />
      </div>
    </div>
  );
}
