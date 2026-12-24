// frontend/src/features/wholesale/pages/WholesaleShopPage.jsx
// Complete Wholesale Clothing B2B Storefront for ClothMart.
// Implements role-based access handling:
//   • Guest: Prompt to sign in or register
//   • Regular Customer: Wholesale application submission modal
//   • Pending Applicant: Review status notice
//   • Rejected Applicant: Rejection reason notice & re-application form
//   • Approved Wholesale Customer / Admin: Full catalogue with wholesale prices & MOQ ordering

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Lock,
  Clock,
  ShieldAlert,
  X,
  ShoppingCart,
  Check,
  Truck,
  ArrowRight,
} from 'lucide-react';
import * as wholesaleService from '../services/wholesaleService.js';
import HeroBannerCarousel from '../../retail/components/HeroBannerCarousel.jsx';
import HomeCollectionRow from '../../retail/components/HomeCollectionRow.jsx';
import WholesaleProductCard from '../components/WholesaleProductCard.jsx';
import BulkQuantitySelector from '../components/BulkQuantitySelector.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Button from '../../../components/common/Button.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useCart } from '../../../context/CartContext.jsx';

// Module-level stale-while-revalidate cache for Wholesale Homepage (cleared on logout/login)
const WHOLESALE_CACHE_TTL_MS = 60 * 1000;
let wholesaleHomeCache = {
  ts: 0,
  userId: null,
  categories: null,
  banners: null,
  showcaseProducts: null,
};

function clearWholesaleHomeCache() {
  wholesaleHomeCache = { ts: 0, userId: null, categories: null, banners: null, showcaseProducts: null };
}

if (typeof window !== 'undefined') {
  window.addEventListener('clothmart:user-logged-out', clearWholesaleHomeCache);
  window.addEventListener('clothmart:user-logged-in', clearWholesaleHomeCache);
}

export default function WholesaleShopPage() {
  const { user, isAuthenticated, isWholesale, isAdmin, refreshUser } = useAuth();
  const { addWholesaleItem, addWholesaleItems, wholesaleItems, wholesaleTotalItems, wholesaleTotalAmount } = useCart();

  // Determine authorized wholesale access early for cache hydration
  const isAuthorized = isWholesale || isAdmin;
  const cacheMatchesUser = isAuthorized && wholesaleHomeCache.userId === (user?.id ?? null);

  // Access status state
  const [appStatus, setAppStatus] = useState(() =>
    isAuthorized ? { status: 'APPROVED', canAccessWholesale: true } : null
  );
  const [checkingStatus, setCheckingStatus] = useState(() => !isAuthorized);

  // Application modal state
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [appForm, setAppForm] = useState({
    businessName: '',
    contactPerson: user?.name || '',
    businessEmail: user?.email || '',
    businessType: 'Boutique Retailer',
    businessAddress: '',
    phone: user?.phone || '',
    taxId: '',
    website: '',
    description: '',
  });
  const [appSubmitting, setAppSubmitting] = useState(false);
  const [appError, setAppError] = useState('');
  const [appSuccess, setAppSuccess] = useState('');

  // Product catalogue states (hydrate immediately from cache when returning to Wholesale Home)
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [showcaseProducts, setShowcaseProducts] = useState(() =>
    cacheMatchesUser && wholesaleHomeCache.showcaseProducts ? wholesaleHomeCache.showcaseProducts : []
  );
  const [categories, setCategories] = useState(() =>
    cacheMatchesUser && wholesaleHomeCache.categories ? wholesaleHomeCache.categories : []
  );
  const [wholesaleBanners, setWholesaleBanners] = useState(() =>
    cacheMatchesUser && wholesaleHomeCache.banners ? wholesaleHomeCache.banners : []
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Filters & Search
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);

  // Mobile drawer
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Quick View Modal
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [modalActiveImage, setModalActiveImage] = useState('');
  const [modalSize, setModalSize] = useState('');
  const [modalColor, setModalColor] = useState('');
  const [modalQty, setModalQty] = useState(1);
  const [modalAddedNotice, setModalAddedNotice] = useState(false);
  const [modalCartError, setModalCartError] = useState('');

  // 1. Check Wholesale Application Status if logged in as regular customer
  useEffect(() => {
    async function checkStatus() {
      if (!isAuthenticated) {
        setCheckingStatus(false);
        return;
      }

      if (isAuthorized) {
        setAppStatus({ status: 'APPROVED', canAccessWholesale: true });
        setCheckingStatus(false);
        return;
      }

      try {
        setCheckingStatus(true);
        const res = await wholesaleService.getWholesaleStatus();
        setAppStatus(res.data);
        if (res.data?.status === 'APPROVED' || res.data?.canAccessWholesale) {
          await refreshUser();
        }
      } catch (err) {
        console.warn('Could not verify wholesale status', err);
        setAppStatus({ status: 'NOT_APPLIED', canAccessWholesale: false });
      } finally {
        setCheckingStatus(false);
      }
    }

    checkStatus();
  }, [isAuthenticated, isAuthorized, refreshUser]);

  // 2. Load Wholesale Categories, Banners & Showcase Collections (skip refetch when cache is fresh)
  useEffect(() => {
    if (!isAuthorized) {
      setCategories([]);
      setWholesaleBanners([]);
      setShowcaseProducts([]);
      return;
    }

    const isFresh =
      wholesaleHomeCache.userId === (user?.id ?? null) &&
      wholesaleHomeCache.showcaseProducts &&
      Date.now() - wholesaleHomeCache.ts < WHOLESALE_CACHE_TTL_MS;
    if (isFresh) return;

    Promise.allSettled([
      wholesaleService.getWholesaleCategories(),
      wholesaleService.getWholesaleBanners(),
      wholesaleService.getWholesaleProducts({ limit: 40, sortBy: 'newest' }),
    ]).then(([catRes, banRes, prodRes]) => {
      const nextCats = catRes.status === 'fulfilled' ? catRes.value.data || [] : [];
      const nextBans = banRes.status === 'fulfilled' ? banRes.value.data || [] : [];
      const nextProds = prodRes.status === 'fulfilled' ? prodRes.value.data?.products || [] : [];

      setCategories(nextCats);
      setWholesaleBanners(nextBans);
      setShowcaseProducts(nextProds);

      wholesaleHomeCache = {
        ts: Date.now(),
        userId: user?.id ?? null,
        categories: nextCats,
        banners: nextBans,
        showcaseProducts: nextProds,
      };
    });
  }, [isAuthorized, user?.id]);

  const hasActiveFilter = Boolean(
    search || selectedCategory || selectedSize || selectedColor || minPrice || maxPrice
  );

  const findCatIdsBySlugs = useCallback(
    (slugList) =>
      categories
        .filter((c) => slugList.includes(c.slug))
        .map((c) => c.id),
    [categories]
  );

  const newLots = useMemo(() => {
    const flagged = showcaseProducts.filter((p) => p.isNewArrival);
    return (flagged.length ? flagged : showcaseProducts).slice(0, 10);
  }, [showcaseProducts]);

  const bestSellerLots = useMemo(() => {
    const flagged = showcaseProducts.filter((p) => p.isBestSeller);
    return flagged.slice(0, 10);
  }, [showcaseProducts]);

  const discountLots = useMemo(
    () => showcaseProducts.filter((p) => Number(p.wholesaleDiscountPct) > 0).slice(0, 10),
    [showcaseProducts]
  );

  const babyGirlsLots = useMemo(() => {
    const ids = findCatIdsBySlugs(['baby-girls']);
    return showcaseProducts.filter((p) => ids.includes(p.categoryId)).slice(0, 10);
  }, [showcaseProducts, findCatIdsBySlugs]);

  const babyBoysLots = useMemo(() => {
    const ids = findCatIdsBySlugs(['baby-boys']);
    return showcaseProducts.filter((p) => ids.includes(p.categoryId)).slice(0, 10);
  }, [showcaseProducts, findCatIdsBySlugs]);

  const newbornAndGiftLots = useMemo(() => {
    const ids = findCatIdsBySlugs(['newborn-clothing', 'newborn-essentials', 'gift-sets']);
    return showcaseProducts.filter((p) => ids.includes(p.categoryId)).slice(0, 10);
  }, [showcaseProducts, findCatIdsBySlugs]);

  const winterLots = useMemo(() => {
    const ids = findCatIdsBySlugs(['winter-collection', 'sweaters-jackets']);
    return showcaseProducts.filter((p) => ids.includes(p.categoryId)).slice(0, 10);
  }, [showcaseProducts, findCatIdsBySlugs]);

  // 3. Load Wholesale Products (Only if authorized)
  const fetchWholesaleProducts = useCallback(async () => {
    if (!isAuthorized) return;

    try {
      setLoading(true);
      setError('');
      const params = {
        search: search || undefined,
        categoryId: selectedCategory || undefined,
        size: selectedSize || undefined,
        color: selectedColor || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        sortBy,
        page: currentPage,
        limit: 12,
      };

      const res = await wholesaleService.getWholesaleProducts(params);
      const data = res.data;
      setProducts(data.products || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotalProducts(data.pagination?.total || 0);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load wholesale products.');
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, search, selectedCategory, selectedSize, selectedColor, minPrice, maxPrice, sortBy, currentPage]);

  useEffect(() => {
    fetchWholesaleProducts();
    const onStockUpdated = () => fetchWholesaleProducts();
    window.addEventListener('clothmart:stock-updated', onStockUpdated);
    return () => window.removeEventListener('clothmart:stock-updated', onStockUpdated);
  }, [fetchWholesaleProducts]);

  // Handle application submission
  const handleApplySubmit = async (e) => {
    e.preventDefault();
    setAppError('');
    setAppSuccess('');

    if (!appForm.businessName || !appForm.contactPerson || !appForm.businessEmail || !appForm.businessAddress || !appForm.phone || !appForm.description || appForm.description.trim().length < 10) {
      setAppError('Please fill in business name, contact person, business email, phone, address, and a description (at least 10 characters).');
      return;
    }

    try {
      setAppSubmitting(true);
      await wholesaleService.submitWholesaleApplication(appForm);
      setAppSuccess('Your wholesale application has been submitted successfully! Our administrative team will review your business credentials.');
      setAppStatus({ status: 'PENDING', canAccessWholesale: false });
      setTimeout(() => {
        setApplyModalOpen(false);
      }, 3000);
    } catch (err) {
      setAppError(err.response?.data?.message || 'Failed to submit application. Please try again.');
    } finally {
      setAppSubmitting(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedCategory('');
    setSelectedSize('');
    setSelectedColor('');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('newest');
    setCurrentPage(1);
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
    setModalQty(product.moq || 1);
    setModalAddedNotice(false);
    setModalCartError('');
  };

  const modalMoq = parseInt(quickViewProduct?.moq, 10) || 1;
  const modalActiveVariant =
    quickViewProduct?.variants?.find(
      (v) => v.size === modalSize && v.color === modalColor
    ) || quickViewProduct?.variants?.[0];

  const modalStock = modalActiveVariant?.stock || 0;
  const isModalOutOfStock = modalStock < modalMoq;

  const handleModalAddToCart = () => {
    setModalCartError('');
    if (!quickViewProduct || !modalActiveVariant || isModalOutOfStock) return;

    if (modalQty < modalMoq) {
      setModalCartError(`Minimum Order Quantity (MOQ) is ${modalMoq} units.`);
      return;
    }

    try {
      addWholesaleItem({
        productId: quickViewProduct.id,
        variantId: modalActiveVariant.id,
        name: quickViewProduct.name,
        slug: quickViewProduct.slug,
        size: modalActiveVariant.size,
        color: modalActiveVariant.color,
        price: quickViewProduct.wholesalePrice,
        wholesalePrice: quickViewProduct.wholesalePrice,
        retailPrice: quickViewProduct.retailPrice,
        moq: modalMoq,
        quantity: modalQty,
        stock: modalActiveVariant.stock,
        imageUrl: modalActiveImage || quickViewProduct.images?.[0]?.url,
      });

      setModalAddedNotice(true);
      setTimeout(() => setModalAddedNotice(false), 2000);
    } catch (err) {
      setModalCartError(err.message);
    }
  };

  // ── Render Access Gates for Unauthorized Roles ──
  const renderAccessGate = () => {
    if (checkingStatus) {
      return (
        <div className="container-page py-16 flex justify-center">
          <Loader size="lg" message="Verifying wholesale account status..." />
        </div>
      );
    }

    // 1. Guest
    if (!isAuthenticated) {
      return (
        <div className="container-page py-12">
          <div className="card p-8 sm:p-12 max-w-xl mx-auto text-center border-primary-100 shadow-md">
            <div className="w-16 h-16 bg-primary-100 rounded-3xl flex items-center justify-center text-primary-700 mx-auto mb-5 shadow-sm">
              <Lock size={30} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Wholesale Access Restricted
            </h2>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Wholesale pricing and bulk ordering are exclusively available to verified business accounts, clothing retailers, and distributors in Bangladesh.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
              <Link to="/login" state={{ from: { pathname: '/shop/wholesale' } }}>
                <Button variant="primary" className="w-full sm:w-auto px-6 py-2.5">
                  Sign In to Wholesale Account
                </Button>
              </Link>
              <Link to="/register" state={{ accountType: 'WHOLESALE' }}>
                <Button variant="secondary" className="w-full sm:w-auto px-6 py-2.5">
                  Register for Wholesale Account
                </Button>
              </Link>
            </div>

            <p className="text-xs text-gray-400">
              Already have a retail account? Sign in and submit your business details for verification.
            </p>
          </div>
        </div>
      );
    }

    // 2. Pending Application
    if (appStatus?.status === 'PENDING') {
      return (
        <div className="container-page py-12">
          <div className="card p-8 sm:p-10 max-w-xl mx-auto text-center border-yellow-200 bg-yellow-50/40">
            <div className="w-16 h-16 bg-yellow-100 rounded-3xl flex items-center justify-center text-yellow-700 mx-auto mb-5">
              <Clock size={32} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Wholesale Application Under Review
            </h2>
            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Thank you for applying for a ClothMart Wholesale Account. Your business application is currently being verified by our admin team.
            </p>
            <div className="bg-white border border-yellow-200 rounded-xl p-4 text-xs text-left mb-6 space-y-1.5">
              <p><span className="font-bold text-gray-700">Business:</span> {appStatus.application?.businessName}</p>
              <p><span className="font-bold text-gray-700">Type:</span> {appStatus.application?.businessType}</p>
              <p><span className="font-bold text-gray-700">Submitted:</span> {new Date(appStatus.application?.createdAt).toLocaleDateString()}</p>
              <p><span className="font-bold text-gray-700">Status:</span> <span className="badge badge-yellow">Under Review</span></p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to="/wholesale/application-status">
                <Button variant="primary" className="w-full sm:w-auto">Track Application Status</Button>
              </Link>
              <Link to="/shop/retail">
                <Button variant="secondary" className="w-full sm:w-auto">Browse Retail Collection</Button>
              </Link>
            </div>
          </div>
        </div>
      );
    }

    // 3. Rejected Application
    if (appStatus?.status === 'REJECTED') {
      return (
        <div className="container-page py-12">
          <div className="card p-8 sm:p-10 max-w-xl mx-auto text-center border-red-200 bg-red-50/40">
            <div className="w-16 h-16 bg-red-100 rounded-3xl flex items-center justify-center text-red-700 mx-auto mb-5">
              <ShieldAlert size={32} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Application Not Approved
            </h2>
            <p className="text-sm text-gray-600 mb-4">
              Your wholesale application could not be approved at this time.
            </p>
            {appStatus.application?.rejectionReason && (
              <div className="bg-white border border-red-200 rounded-xl p-4 text-xs text-red-800 text-left mb-6">
                <span className="font-bold block mb-1">Reason provided by Admin:</span>
                {appStatus.application.rejectionReason}
              </div>
            )}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to="/wholesale/apply">
                <Button variant="primary" className="w-full sm:w-auto">
                  Edit &amp; Resubmit Application
                </Button>
              </Link>
              <Link to="/wholesale/application-status">
                <Button variant="secondary" className="w-full sm:w-auto">
                  View Full Status
                </Button>
              </Link>
            </div>
          </div>
        </div>
      );
    }

    // 3.5 Approved Application (syncing session)
    if (appStatus?.status === 'APPROVED' || appStatus?.canAccessWholesale) {
      return (
        <div className="container-page py-16 flex justify-center">
          <Loader size="lg" message="Activating your approved wholesale catalogue..." />
        </div>
      );
    }

    // 4. Regular Customer (Not applied yet)
    return (
      <div className="container-page py-12">
        <div className="card p-8 sm:p-12 max-w-xl mx-auto text-center border-primary-200 shadow-md">
          <div className="w-16 h-16 bg-primary-100 rounded-3xl flex items-center justify-center text-primary-700 mx-auto mb-5 shadow-sm">
            <Building2 size={32} />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Unlock Wholesale &amp; Bulk Pricing
          </h2>
          <p className="text-sm text-gray-600 mb-6 leading-relaxed">
            You are signed in as a regular customer. To view wholesale prices (up to 50% discount) and place bulk orders with Minimum Order Quantity (MOQ), please apply for a verified wholesale account.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/wholesale/apply">
              <Button
                variant="primary"
                className="w-full sm:w-auto px-8 py-3 font-bold text-sm shadow-md"
              >
                Apply for Wholesale Account
              </Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => setApplyModalOpen(true)}
              className="w-full sm:w-auto px-6 py-3 text-sm"
            >
              Quick Form
            </Button>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-100 grid grid-cols-2 gap-4 text-left text-xs text-gray-500">
            <div>
              <p className="font-bold text-gray-800 mb-1">✓ Bulk Pricing</p>
              <p>Substantial volume discounts direct from suppliers.</p>
            </div>
            <div>
              <p className="font-bold text-gray-800 mb-1">✓ Fast Verification</p>
              <p>Simple business form verified by admin.</p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const wholesaleFallbackBanner = (
    <section className="bg-gradient-to-r from-gray-900 via-primary-950 to-gray-900 text-white py-12 px-4 shadow-sm border-b border-gray-800">
      <div className="container-page text-center max-w-3xl">
        <div className="inline-flex items-center gap-2 bg-primary-500/20 text-primary-300 border border-primary-500/30 px-3.5 py-1.5 rounded-full text-xs font-bold mb-4">
          <Building2 size={14} /> ClothMart B2B Wholesale Portal · Bangladesh
        </div>
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight mb-3">
          Wholesale Clothing Catalogue
        </h1>
        <p className="text-sm sm:text-base text-gray-300 font-normal leading-relaxed mb-5">
          Direct manufacturer bulk pricing, lot-based distribution, and MOQ ordering for apparel retailers, boutiques, and merchants across Bangladesh.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-2.5 text-[11px] font-semibold text-primary-200 mb-2">
          <span className="bg-white/10 border border-white/15 px-3 py-1 rounded-full">✓ Factory Tiered Pricing</span>
          <span className="bg-white/10 border border-white/15 px-3 py-1 rounded-full">✓ Verified MOQ Bulk Lots</span>
          <span className="bg-white/10 border border-white/15 px-3 py-1 rounded-full">✓ Nationwide B2B Delivery</span>
        </div>

        {/* Wholesale Cart Pill if items exist */}
        {wholesaleTotalItems > 0 && (
          <Link
            to="/cart"
            className="mt-6 inline-flex items-center gap-3 bg-white/10 hover:bg-white/20 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/20 text-xs transition"
          >
            <ShoppingCart size={16} className="text-primary-400" />
            <span>
              Wholesale Cart: <strong className="text-white">{wholesaleTotalItems} units</strong> ({formatPrice(wholesaleTotalAmount)}) →
            </span>
          </Link>
        )}
      </div>
    </section>
  );

  return (
    <div className="bg-gray-50 min-h-screen pb-16">
      {/* ── Wholesale B2B Banner Carousel (Active Wholesale Banners + Fallback) ── */}
      <HeroBannerCarousel
        portal="WHOLESALE"
        banners={isAuthorized ? wholesaleBanners : []}
        fallback={wholesaleFallbackBanner}
      />

      {/* ── If Not Authorized, Render Gate ── */}
      {!isAuthorized ? (
        renderAccessGate()
      ) : (
        <div className="container-page pt-8 space-y-4">
          {categories.length > 0 && (
                <section className="pb-4">
                  <div className="flex items-end justify-between mb-5">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600 block mb-0.5">
                        B2B Wholesale Categories
                      </span>
                      <h2 className="text-xl sm:text-2xl font-black text-gray-900">
                        Featured Wholesale Categories
                      </h2>
                    </div>
                    <Link
                      to="/wholesale/shop"
                      className="text-xs font-bold uppercase tracking-wider text-primary-600 hover:text-primary-700 inline-flex items-center gap-1"
                    >
                      Shop All Lots <ArrowRight size={13} />
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/wholesale/shop?categoryId=${cat.id}`}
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
              )}

              <HomeCollectionRow
                title="New Wholesale Lots"
                subtitle="Latest Factory Arrivals"
                products={newLots}
                onViewAll={() => navigate('/wholesale/shop?newArrival=true')}
                renderCard={(product) => <WholesaleProductCard key={product.id} product={product} />}
              />
              <HomeCollectionRow
                title="Best Selling Wholesale Lots"
                subtitle="Top B2B Picks"
                badgeColor="text-amber-600"
                products={bestSellerLots}
                onViewAll={() => navigate('/wholesale/shop?bestSeller=true')}
                renderCard={(product) => <WholesaleProductCard key={product.id} product={product} />}
              />
              <HomeCollectionRow
                title="Bulk Discount Offers"
                subtitle="Extra Wholesale Savings"
                badgeColor="text-rose-600"
                products={discountLots}
                onViewAll={() => navigate('/wholesale/shop?onSale=true')}
                renderCard={(product) => <WholesaleProductCard key={product.id} product={product} />}
              />
              <HomeCollectionRow
                title="Baby Girls Wholesale"
                subtitle="Frocks, Dresses & Sets"
                products={babyGirlsLots}
                onViewAll={() => {
                  const id = findCatIdsBySlugs(['baby-girls'])[0];
                  navigate(id ? `/wholesale/shop?categoryId=${id}` : '/wholesale/shop');
                }}
                renderCard={(product) => <WholesaleProductCard key={product.id} product={product} />}
              />
              <HomeCollectionRow
                title="Baby Boys Wholesale"
                subtitle="Smart Outfits & Casuals"
                products={babyBoysLots}
                onViewAll={() => {
                  const id = findCatIdsBySlugs(['baby-boys'])[0];
                  navigate(id ? `/wholesale/shop?categoryId=${id}` : '/wholesale/shop');
                }}
                renderCard={(product) => <WholesaleProductCard key={product.id} product={product} />}
              />
              <HomeCollectionRow
                title="Newborn Essentials & Gift Sets"
                subtitle="Gentle Organic Cotton Lots"
                products={newbornAndGiftLots}
                onViewAll={() => {
                  const id = findCatIdsBySlugs(['newborn-clothing', 'newborn-essentials', 'gift-sets'])[0];
                  navigate(id ? `/wholesale/shop?categoryId=${id}` : '/wholesale/shop');
                }}
                renderCard={(product) => <WholesaleProductCard key={product.id} product={product} />}
              />
              <HomeCollectionRow
                title="Winter & Cozy Knits"
                subtitle="Seasonal Bulk Warmth"
                products={winterLots}
                onViewAll={() => {
                  const id = findCatIdsBySlugs(['winter-collection', 'sweaters-jackets'])[0];
                  navigate(id ? `/wholesale/shop?categoryId=${id}` : '/wholesale/shop');
                }}
                renderCard={(product) => <WholesaleProductCard key={product.id} product={product} />}
              />
            </div>
      )}

      {/* ── Wholesale Application Modal ── */}
      <Modal
        isOpen={applyModalOpen}
        onClose={() => setApplyModalOpen(false)}
        title="Apply for a Wholesale Account"
        size="lg"
      >
        <form onSubmit={handleApplySubmit} className="space-y-4">
          <p className="text-xs text-gray-500 mb-4">
            Provide your business credentials. Once approved by the administrator, your account will have direct access to bulk trade discounts and wholesale ordering.
          </p>

          {appError && <Alert type="error" message={appError} className="text-xs" />}
          {appSuccess && <Alert type="success" message={appSuccess} className="text-xs" />}

          <div>
            <label className="label text-xs">Business / Store Name *</label>
            <input
              type="text"
              required
              value={appForm.businessName}
              onChange={(e) => setAppForm({ ...appForm, businessName: e.target.value })}
              placeholder="e.g. Dhaka Fashion Boutique"
              className="input text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label text-xs">Owner / Contact Person *</label>
              <input
                type="text"
                required
                value={appForm.contactPerson}
                onChange={(e) => setAppForm({ ...appForm, contactPerson: e.target.value })}
                placeholder="Full name"
                className="input text-xs"
              />
            </div>
            <div>
              <label className="label text-xs">Business Email *</label>
              <input
                type="email"
                required
                value={appForm.businessEmail}
                onChange={(e) => setAppForm({ ...appForm, businessEmail: e.target.value })}
                placeholder="business@example.com"
                className="input text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label text-xs">Business Type *</label>
              <select
                value={appForm.businessType}
                onChange={(e) => setAppForm({ ...appForm, businessType: e.target.value })}
                className="input text-xs"
              >
                <option value="Boutique Retailer">Boutique Retailer</option>
                <option value="Online Apparel Seller">Online Apparel Seller</option>
                <option value="Wholesale Distributor">Wholesale Distributor</option>
                <option value="Department Store">Department Store</option>
                <option value="Clothing Merchant">Clothing Merchant</option>
              </select>
            </div>

            <div>
              <label className="label text-xs">Contact Phone *</label>
              <input
                type="text"
                required
                value={appForm.phone}
                onChange={(e) => setAppForm({ ...appForm, phone: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="input text-xs"
              />
            </div>
          </div>

          <div>
            <label className="label text-xs">Business Address (City / Division) *</label>
            <textarea
              required
              rows={2}
              value={appForm.businessAddress}
              onChange={(e) => setAppForm({ ...appForm, businessAddress: e.target.value })}
              placeholder="e.g. Shop 24, New Market, Dhaka"
              className="input text-xs"
            />
          </div>

          <div>
            <label className="label text-xs">Business Description *</label>
            <textarea
              required
              rows={2}
              value={appForm.description}
              onChange={(e) => setAppForm({ ...appForm, description: e.target.value })}
              placeholder="Describe your retail store, monthly volume, and product interests..."
              className="input text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label text-xs">Trade License / TIN (Optional)</label>
              <input
                type="text"
                value={appForm.taxId}
                onChange={(e) => setAppForm({ ...appForm, taxId: e.target.value })}
                placeholder="TIN or License Number"
                className="input text-xs"
              />
            </div>
            <div>
              <label className="label text-xs">Website or Facebook Page (Optional)</label>
              <input
                type="text"
                value={appForm.website}
                onChange={(e) => setAppForm({ ...appForm, website: e.target.value })}
                placeholder="https://facebook.com/..."
                className="input text-xs"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setApplyModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={appSubmitting}
            >
              Submit Application
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Quick View Wholesale Lot Modal ── */}
      <Modal
        isOpen={Boolean(quickViewProduct)}
        onClose={() => setQuickViewProduct(null)}
        title={quickViewProduct?.name || 'Wholesale Lot Specifications'}
        size="2xl"
      >
        {quickViewProduct && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <div className="aspect-[3/4] bg-gray-100 rounded-xl overflow-hidden mb-3 border border-gray-100">
                <img
                  src={modalActiveImage}
                  alt={quickViewProduct.name}
                  className="w-full h-full object-cover object-center"
                />
              </div>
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

            <div className="flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="badge badge-purple">{quickViewProduct.category?.name || 'Wholesale Lot'}</span>
                  <span className="badge badge-yellow font-bold">MOQ: {modalMoq} units</span>
                </div>

                <h3 className="text-xl font-bold text-gray-900 mb-2 leading-snug">
                  {quickViewProduct.name}
                </h3>

                <p className="text-xs text-gray-600 mb-4 leading-relaxed">
                  {quickViewProduct.description}
                </p>

                {/* Wholesale Pricing Tier */}
                <div className="bg-primary-50/70 border border-primary-200 rounded-xl p-3.5 mb-4">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-[10px] text-gray-500 font-bold uppercase block">
                        Wholesale Unit Price
                      </span>
                      <span className="text-2xl font-black text-primary-700">
                        {formatPrice(quickViewProduct.wholesalePrice)}
                      </span>
                    </div>
                    {quickViewProduct.retailPrice && (
                      <div className="text-right">
                        <span className="text-xs text-gray-400 block line-through">
                          Retail: {formatPrice(quickViewProduct.retailPrice)}
                        </span>
                        <span className="badge badge-green text-[10px] font-bold">
                          Bulk Trade Margin
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Multi-Variant Bulk Quick Add */}
                <MultiVariantSelector
                  product={quickViewProduct}
                  orderType="WHOLESALE"
                  existingCartItems={wholesaleItems}
                  onAddVariants={async (selectedList) => {
                    const imgUrl = modalActiveImage || quickViewProduct.images?.[0]?.url;
                    await addWholesaleItems(
                      selectedList.map(({ variant, qty }) => ({
                        productId: quickViewProduct.id,
                        variantId: variant.id,
                        name: quickViewProduct.name,
                        slug: quickViewProduct.slug,
                        size: variant.size,
                        color: variant.color,
                        price: quickViewProduct.wholesalePrice,
                        wholesalePrice: quickViewProduct.wholesalePrice,
                        retailPrice: quickViewProduct.retailPrice,
                        moq: modalMoq,
                        quantity: qty,
                        stock: variant.stock,
                        imageUrl: imgUrl,
                      }))
                    );
                  }}
                />
              </div>

              <div className="space-y-2 pt-3 border-t border-gray-100 mt-3">
                <div className="flex items-center justify-between text-[10px] text-gray-500">
                  <span className="flex items-center gap-1">
                    <Truck size={12} className="text-primary-600" /> B2B Delivery in BD
                  </span>
                  <Link
                    to={`/shop/wholesale/${quickViewProduct.slug}`}
                    className="text-primary-600 hover:underline font-bold"
                  >
                    View Full Details Page →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
