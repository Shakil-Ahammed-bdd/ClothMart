// frontend/src/features/retail/pages/RetailShopPage.jsx
// Complete Retail Clothing Store page for regular customers.
// Includes search, multi-category filters, price range, size/color selectors,
// sorting, pagination, Quick View details modal, and live Cart integration.

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Truck,
} from 'lucide-react';
import * as retailService from '../services/retailService.js';
import { getStorefrontConfig } from '../../../services/storefrontService.js';
import HomeCollectionRow from '../components/HomeCollectionRow.jsx';
import HeroBannerCarousel from '../components/HeroBannerCarousel.jsx';
import MultiVariantSelector from '../../products/components/MultiVariantSelector.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Button from '../../../components/common/Button.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { useCart } from '../../../context/CartContext.jsx';

// Module-level stale-while-revalidate cache for instant Logo → Homepage return
const RETAIL_CACHE_TTL_MS = 60 * 1000;
let retailHomeCache = {
  ts: 0,
  categories: null,
  storeCfg: null,
  showcaseProducts: null,
  defaultProducts: null,
  defaultTotalPages: 1,
  defaultTotalProducts: 0,
};

export default function RetailShopPage() {
  const { addRetailItems, retailItems } = useCart();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const hasWarmCache = Boolean(retailHomeCache.showcaseProducts && retailHomeCache.categories);

  // Data states (hydrate immediately from cache when returning to Homepage)
  const [products, setProducts] = useState(() => retailHomeCache.defaultProducts || []);
  const [showcaseProducts, setShowcaseProducts] = useState(() => retailHomeCache.showcaseProducts || []);
  const [categories, setCategories] = useState(() => retailHomeCache.categories || []);
  const [storeCfg, setStoreCfg] = useState(() => retailHomeCache.storeCfg || null);
  const [loading, setLoading] = useState(() => !retailHomeCache.defaultProducts);
  const [error, setError] = useState('');

  // Filter & Search states
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [onlyNewArrival, setOnlyNewArrival] = useState(false);
  const [onlyOnSale, setOnlyOnSale] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(() => retailHomeCache.defaultTotalPages || 1);
  const [totalProducts, setTotalProducts] = useState(() => retailHomeCache.defaultTotalProducts || 0);

  // Mobile filter drawer state
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Quick View / Product Details Modal state
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [modalActiveImage, setModalActiveImage] = useState('');
  const [modalSize, setModalSize] = useState('');
  const [modalColor, setModalColor] = useState('');
  const [modalQty, setModalQty] = useState(1);
  const [modalAddedNotice, setModalAddedNotice] = useState(false);

  // Update homepage SEO title
  useEffect(() => {
    document.title = 'ClothMart – Online Kids Clothing Store | Retail & Wholesale';
  }, []);

  // 1. Fetch Categories, Storefront Config & Showcase Products (skip if cache is fresh)
  useEffect(() => {
    const isFresh = hasWarmCache && Date.now() - retailHomeCache.ts < RETAIL_CACHE_TTL_MS;
    if (isFresh) return;

    async function loadInitial() {
      try {
        const [catRes, cfgRes, showRes] = await Promise.allSettled([
          retailService.getCategories(),
          getStorefrontConfig(),
          retailService.getRetailProducts({ limit: 50, sortBy: 'newest' }),
        ]);
        const nextCats = catRes.status === 'fulfilled' ? catRes.value.data || [] : retailHomeCache.categories || [];
        const nextCfg = cfgRes.status === 'fulfilled' ? cfgRes.value.data || null : retailHomeCache.storeCfg || null;
        const nextShowcase = showRes.status === 'fulfilled' ? showRes.value.data?.products || [] : retailHomeCache.showcaseProducts || [];

        if (catRes.status === 'fulfilled') setCategories(nextCats);
        if (cfgRes.status === 'fulfilled') setStoreCfg(nextCfg);
        if (showRes.status === 'fulfilled') {
          setShowcaseProducts(nextShowcase);
          const derivedDefault = nextShowcase.slice(0, 12);
          const totalFromApi = showRes.value.data?.pagination?.total || nextShowcase.length;
          const totalPagesFromApi = Math.max(1, Math.ceil(totalFromApi / 12));
          if (!retailHomeCache.defaultProducts && derivedDefault.length > 0) {
            setProducts(derivedDefault);
            setTotalProducts(totalFromApi);
            setTotalPages(totalPagesFromApi);
            setLoading(false);
          }
          retailHomeCache = {
            ...retailHomeCache,
            ts: Date.now(),
            categories: nextCats,
            storeCfg: nextCfg,
            showcaseProducts: nextShowcase,
            defaultProducts: retailHomeCache.defaultProducts || derivedDefault,
            defaultTotalProducts: totalFromApi,
            defaultTotalPages: totalPagesFromApi,
          };
        } else {
          retailHomeCache = {
            ...retailHomeCache,
            ts: Date.now(),
            categories: nextCats,
            storeCfg: nextCfg,
            showcaseProducts: nextShowcase,
          };
        }
      } catch (err) {
        console.error('Failed to load initial storefront data', err);
      }
    }
    loadInitial();
  }, [hasWarmCache]);

  // Sync URL query parameters (?category=<slug>, ?search=, ?newArrival=true, ?onSale=true)
  useEffect(() => {
    const catSlug = searchParams.get('category');
    const urlSearch = searchParams.get('search');
    const urlNew = searchParams.get('newArrival') === 'true';
    const urlSale = searchParams.get('onSale') === 'true';

    setOnlyNewArrival(urlNew);
    setOnlyOnSale(urlSale);
    if (urlSearch !== null) setSearch(urlSearch);

    if (catSlug && categories.length > 0) {
      const matched = categories.find((c) => c.slug === catSlug || String(c.id) === catSlug);
      if (matched) {
        setSelectedCategory(String(matched.id));
        setCurrentPage(1);
        setTimeout(() => {
          document.getElementById('catalog-grid')?.scrollIntoView({ behavior: 'smooth' });
        }, 80);
      }
    } else if (!catSlug && !urlSearch && !urlNew && !urlSale) {
      // Keep clean homepage state when navigating back to / or /shop/retail
    }
  }, [searchParams, categories]);

  // 2. Fetch Products whenever filter/sort/page changes (stale-while-revalidate on default view)
  const fetchProducts = useCallback(async ({ force = false } = {}) => {
    const isDefaultQuery =
      !search &&
      !selectedCategory &&
      !selectedSize &&
      !selectedColor &&
      !minPrice &&
      !maxPrice &&
      !onlyNewArrival &&
      !onlyOnSale &&
      sortBy === 'newest' &&
      currentPage === 1;

    if (
      !force &&
      isDefaultQuery &&
      (!retailHomeCache.defaultProducts || Date.now() - retailHomeCache.ts < RETAIL_CACHE_TTL_MS)
    ) {
      // On initial default load, loadInitial() already fetches showcase products and derives defaultProducts
      return;
    }

    try {
      // Do not hide cached products with a full loading state on background refresh
      if (!isDefaultQuery || !retailHomeCache.defaultProducts) {
        setLoading(true);
      }
      setError('');
      const params = {
        search: search || undefined,
        categoryId: selectedCategory || undefined,
        size: selectedSize || undefined,
        color: selectedColor || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        newArrival: onlyNewArrival ? 'true' : undefined,
        onSale: onlyOnSale ? 'true' : undefined,
        sortBy,
        page: currentPage,
        limit: 12,
      };

      const res = await retailService.getRetailProducts(params);
      const data = res.data;
      const list = data.products || [];
      const tPages = data.pagination?.totalPages || 1;
      const tTotal = data.pagination?.total || 0;

      setProducts(list);
      setTotalPages(tPages);
      setTotalProducts(tTotal);

      if (isDefaultQuery) {
        retailHomeCache = {
          ...retailHomeCache,
          ts: Date.now(),
          defaultProducts: list,
          defaultTotalPages: tPages,
          defaultTotalProducts: tTotal,
        };
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        (err.code === 'ERR_NETWORK' || !err.response
          ? 'Unable to connect to the ClothMart API server. Please check that the backend is running.'
          : 'Unable to load retail clothing catalogue. Please try again.');
      setError(msg);
      if (!retailHomeCache.defaultProducts) setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory, selectedSize, selectedColor, minPrice, maxPrice, onlyNewArrival, onlyOnSale, sortBy, currentPage]);

  useEffect(() => {
    fetchProducts();
    const onStockUpdated = () => fetchProducts({ force: true });
    window.addEventListener('clothmart:stock-updated', onStockUpdated);
    return () => window.removeEventListener('clothmart:stock-updated', onStockUpdated);
  }, [fetchProducts]);

  // Reset all filters
  const handleResetFilters = () => {
    setSearch('');
    setSelectedCategory('');
    setSelectedSize('');
    setSelectedColor('');
    setMinPrice('');
    setMaxPrice('');
    setOnlyNewArrival(false);
    setOnlyOnSale(false);
    setSortBy('newest');
    setCurrentPage(1);
    if (searchParams.toString()) setSearchParams({});
  };

  // Open Quick View Modal
  const handleOpenQuickView = (product) => {
    setQuickViewProduct(product);
    setModalActiveImage(
      product.images?.find((img) => img.isPrimary)?.url ||
      product.images?.[0]?.url ||
      ''
    );
    const variants = product.variants || [];
    setModalSize(variants[0]?.size || '');
    setModalColor(variants[0]?.color || '');
    setModalQty(1);
    setModalAddedNotice(false);
  };

  // Active variant inside the modal
  const modalActiveVariant = quickViewProduct?.variants?.find(
    (v) => v.size === modalSize && v.color === modalColor
  ) || quickViewProduct?.variants?.[0];

  const modalStock = modalActiveVariant?.stock || 0;
  const isModalOutOfStock = modalStock <= 0;

  // Add to cart from Quick View Modal
  const handleModalAddToCart = () => {
    if (!quickViewProduct || !modalActiveVariant || isModalOutOfStock) return;

    addItem({
      productId: quickViewProduct.id,
      variantId: modalActiveVariant.id,
      name: quickViewProduct.name,
      slug: quickViewProduct.slug,
      size: modalActiveVariant.size,
      color: modalActiveVariant.color,
      price: quickViewProduct.retailPrice,
      quantity: modalQty,
      stock: modalActiveVariant.stock,
      imageUrl: modalActiveImage || quickViewProduct.images?.[0]?.url,
    });

    setModalAddedNotice(true);
    setTimeout(() => setModalAddedNotice(false), 2000);
  };

  const hasActiveFilter = Boolean(
    search || selectedCategory || selectedSize || selectedColor || minPrice || maxPrice || onlyNewArrival || onlyOnSale
  );

  const goToCategoryShop = (catId) => {
    navigate(catId ? `/shop?category=${catId}` : '/shop');
  };

  const findCatIdsBySlugs = (slugs) =>
    categories.filter((c) => slugs.includes(c.slug)).map((c) => c.id);

  const filterShowcaseBySlugs = (slugs) => {
    const ids = findCatIdsBySlugs(slugs);
    return showcaseProducts.filter((p) => ids.includes(p.categoryId));
  };

  const newArrivals = showcaseProducts.filter((p) => p.isNewArrival);
  const bestSellers = showcaseProducts.filter((p) => p.isBestSeller);
  const saleProducts = showcaseProducts.filter((p) => Number(p.retailDiscountPct) > 0);
  const babyGirls = filterShowcaseBySlugs(['baby-girls']);
  const babyBoys = filterShowcaseBySlugs(['baby-boys']);
  const newbornAndGifts = filterShowcaseBySlugs(['newborn-clothing', 'newborn-essentials', 'gift-sets', 'mother-baby-essentials']);
  const winterKnits = filterShowcaseBySlugs(['winter-collection', 'sweaters-jackets']);
  const partyWear = filterShowcaseBySlugs(['dresses-party-wear']);
  const shoesAndAcc = filterShowcaseBySlugs(['shoes', 'accessories']);
  const recentlyViewedIds = (() => {
    try {
      return JSON.parse(localStorage.getItem('clothmart_recently_viewed') || '[]');
    } catch {
      return [];
    }
  })();
  const recentlyViewed = showcaseProducts.filter((p) => recentlyViewedIds.includes(p.id));

  return (
    <div className="bg-gray-50 min-h-screen pb-16">
      {/* ── Hero Banner Carousel (Dynamic Admin-Uploaded Banners + Fallback) ── */}
      <HeroBannerCarousel
        portal="RETAIL"
        banners={storeCfg?.heroBanners || []}
        storeCfg={storeCfg}
        hasSaleProducts={saleProducts.length > 0}
        onShopAll={() => navigate('/shop')}
        onExploreSale={() => navigate('/shop?onSale=true')}
      />

      {/* ── Featured Categories & Curated Collections (with instant skeleton) ── */}
      {showcaseProducts.length === 0 && loading ? (
        <div className="container-page pt-4 space-y-6" aria-busy="true" aria-label="Loading homepage collections">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="bg-white border border-gray-200 rounded-2xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-gray-200" />
                <div className="p-3">
                  <div className="h-3.5 w-2/3 bg-gray-200 rounded" />
                </div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="animate-pulse space-y-2.5">
                <div className="aspect-[3/4] bg-gray-200 rounded-lg" />
                <div className="h-3.5 w-3/4 bg-gray-200 rounded" />
                <div className="h-3.5 w-1/3 bg-gray-200 rounded" />
              </div>
            ))}
          </div>
        </div>
      ) : showcaseProducts.length > 0 ? (
        <div className="container-page pt-4 space-y-4">
          {/* Featured Categories Grid */}
          <section className="pb-4">
            <div className="flex items-end justify-between mb-5">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600 block mb-0.5">
                  Shop by Category
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-gray-900">Featured Categories</h2>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/category/${encodeURIComponent(cat.slug)}`}
                  className="group block bg-white border border-gray-200 rounded-2xl overflow-hidden text-left hover:border-primary-400 hover:shadow-md transition"
                >
                  <div className="aspect-[4/3] bg-primary-50 overflow-hidden">
                    {typeof cat.imageUrl === 'string' && cat.imageUrl.trim() ? (
                      <img
                        src={cat.imageUrl.trim()}
                        alt={cat.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div
                        role="img"
                        aria-label={`${cat.name}: no category image`}
                        className="w-full h-full flex items-center justify-center bg-gray-100 text-gray-400"
                      >
                        <span className="text-[11px] font-medium">No category image</span>
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <span className="text-xs font-bold text-gray-900 group-hover:text-primary-600 line-clamp-1">
                      {cat.name}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <HomeCollectionRow
            title="New Arrivals"
            subtitle="Just Landed"
            products={newArrivals}
            onQuickView={handleOpenQuickView}
            onViewAll={() => navigate('/shop?newArrival=true')}
          />
          <HomeCollectionRow
            title="Best Sellers"
            subtitle="Customer Favorites"
            badgeColor="text-amber-600"
            products={bestSellers}
            onQuickView={handleOpenQuickView}
            onViewAll={() => navigate('/shop?bestSeller=true')}
          />
          <HomeCollectionRow
            title="Baby Girls Collection"
            subtitle="Frocks, Dresses & Sets"
            products={babyGirls}
            onQuickView={handleOpenQuickView}
            onViewAll={() => goToCategoryShop(findCatIdsBySlugs(['baby-girls'])[0])}
          />
          <HomeCollectionRow
            title="Baby Boys Collection"
            subtitle="Smart Outfits & Casuals"
            products={babyBoys}
            onQuickView={handleOpenQuickView}
            onViewAll={() => goToCategoryShop(findCatIdsBySlugs(['baby-boys'])[0])}
          />
          <HomeCollectionRow
            title="Newborn Essentials & Gift Sets"
            subtitle="Gentle Organic Cotton"
            products={newbornAndGifts}
            onQuickView={handleOpenQuickView}
            onViewAll={() => goToCategoryShop(findCatIdsBySlugs(['newborn-clothing', 'gift-sets'])[0])}
          />
          <HomeCollectionRow
            title="Winter & Cozy Knits"
            subtitle="Seasonal Warmth"
            products={winterKnits}
            onQuickView={handleOpenQuickView}
            onViewAll={() => goToCategoryShop(findCatIdsBySlugs(['winter-collection', 'sweaters-jackets'])[0])}
          />
          <HomeCollectionRow
            title="Party Wear & Special Occasions"
            subtitle="Festive Edit"
            products={partyWear}
            onQuickView={handleOpenQuickView}
            onViewAll={() => goToCategoryShop(findCatIdsBySlugs(['dresses-party-wear'])[0])}
          />
          <HomeCollectionRow
            title="Shoes, Bags & Accessories"
            subtitle="Complete the Look"
            products={shoesAndAcc}
            onQuickView={handleOpenQuickView}
            onViewAll={() => goToCategoryShop(findCatIdsBySlugs(['shoes', 'accessories'])[0])}
          />
          <HomeCollectionRow
            title="Recently Viewed"
            subtitle="Pick Up Where You Left Off"
            products={recentlyViewed}
            onQuickView={handleOpenQuickView}
          />
        </div>
      ) : null}

      {/* ── Quick View / Product Details Modal ── */}
      <Modal
        isOpen={Boolean(quickViewProduct)}
        onClose={() => setQuickViewProduct(null)}
        title={quickViewProduct?.name || 'Product Details'}
        size="2xl"
      >
        {quickViewProduct && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left: Product Images Gallery */}
            <div>
              <div className="aspect-[3/4] bg-gray-100 rounded-xl overflow-hidden mb-3 border border-gray-100">
                <img
                  src={modalActiveImage}
                  alt={quickViewProduct.name}
                  className="w-full h-full object-cover object-center"
                />
              </div>
              {/* Thumbnail strip */}
              {quickViewProduct.images?.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {quickViewProduct.images.map((img) => (
                    <button
                      key={img.id}
                      onClick={() => setModalActiveImage(img.url)}
                      className={`w-16 h-20 rounded-lg overflow-hidden border-2 transition flex-shrink-0 ${
                        modalActiveImage === img.url
                          ? 'border-primary-600'
                          : 'border-gray-200 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={img.url} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: Info, Price, Variants & Add to Cart */}
            <div className="flex flex-col justify-between">
              <div>
                <span className="badge badge-purple mb-2">
                  {quickViewProduct.category?.name || 'Apparel'}
                </span>
                <h3 className="text-xl font-bold text-gray-900 mb-2 leading-snug">
                  {quickViewProduct.name}
                </h3>

                <p className="text-sm text-gray-600 mb-4 leading-relaxed">
                  {quickViewProduct.description}
                </p>

                {/* Retail Price Callout */}
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 mb-4">
                  <span className="text-xs text-gray-400 block font-medium">Regular Retail Price</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-primary-700">
                      {formatPrice(quickViewProduct.retailPrice)}
                    </span>
                    {Number(quickViewProduct.retailDiscountPct) > 0 && Number(quickViewProduct.basePrice) > Number(quickViewProduct.retailPrice) && (
                      <span className="text-sm text-gray-400 line-through">
                        {formatPrice(quickViewProduct.basePrice)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Multi-Variant Quick Add */}
                <MultiVariantSelector
                  product={quickViewProduct}
                  orderType="RETAIL"
                  existingCartItems={retailItems}
                  onAddVariants={async (selectedList) => {
                    const imgUrl = modalActiveImage || quickViewProduct.images?.[0]?.url;
                    await addRetailItems(
                      selectedList.map(({ variant, qty }) => ({
                        productId: quickViewProduct.id,
                        variantId: variant.id,
                        name: quickViewProduct.name,
                        slug: quickViewProduct.slug,
                        size: variant.size,
                        color: variant.color,
                        price: quickViewProduct.retailPrice,
                        quantity: qty,
                        stock: variant.stock,
                        imageUrl: imgUrl,
                      }))
                    );
                  }}
                />
              </div>

              <div className="pt-3 border-t border-gray-100 mt-3">
                <div className="flex items-center justify-between text-[11px] text-gray-500">
                  <span className="flex items-center gap-1">
                    <Truck size={13} className="text-primary-600" /> Cash on Delivery available
                  </span>
                  <span className="flex items-center gap-1">
                    <ShieldCheck size={13} className="text-primary-600" /> Quality guaranteed
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
