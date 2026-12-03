// frontend/src/features/wholesale/pages/WholesaleShopPage.jsx
// Complete Wholesale Clothing B2B Storefront for ClothMart.
// Implements role-based access handling:
//   • Guest: Prompt to sign in or register
//   • Regular Customer: Wholesale application submission modal
//   • Pending Applicant: Review status notice
//   • Rejected Applicant: Rejection reason notice & re-application form
//   • Approved Wholesale Customer / Admin: Full catalogue with wholesale prices & MOQ ordering

import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Lock,
  Clock,
  ShieldAlert,
  SlidersHorizontal,
  X,
  ShoppingCart,
  Check,
  Truck,
} from 'lucide-react';
import * as wholesaleService from '../services/wholesaleService.js';
import * as retailService from '../../retail/services/retailService.js';
import WholesaleProductCard from '../components/WholesaleProductCard.jsx';
import BulkQuantitySelector from '../components/BulkQuantitySelector.jsx';
import ProductGrid from '../../products/components/ProductGrid.jsx';
import ProductSearch from '../../products/components/ProductSearch.jsx';
import ProductSort from '../../products/components/ProductSort.jsx';
import ProductFilters from '../../products/components/ProductFilters.jsx';
import ProductPagination from '../../products/components/ProductPagination.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Button from '../../../components/common/Button.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useCart } from '../../../context/CartContext.jsx';

export default function WholesaleShopPage() {
  const { user, isAuthenticated, isWholesale, isAdmin, refreshUser } = useAuth();
  const { addWholesaleItem, wholesaleTotalItems, wholesaleTotalAmount } = useCart();

  // Access status state
  const [appStatus, setAppStatus] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(true);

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

  // Product catalogue states
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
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

  // Determine authorized wholesale access
  const isAuthorized = isWholesale || isAdmin;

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

  // 2. Load Categories
  useEffect(() => {
    async function loadCategories() {
      try {
        const res = await retailService.getCategories();
        setCategories(res.data || []);
      } catch (err) {
        console.error('Failed to load categories', err);
      }
    }
    loadCategories();
  }, []);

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

  return (
    <div className="bg-gray-50 min-h-screen pb-16">
      {/* ── Wholesale B2B Banner ── */}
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

      {/* ── If Not Authorized, Render Gate ── */}
      {!isAuthorized ? (
        renderAccessGate()
      ) : (
        /* ── Authorized Wholesale Storefront ── */
        <div className="container-page py-8">
          {/* Top Controls: Search Bar & Sort */}
          <div className="card p-4 mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="w-full md:max-w-md">
              <ProductSearch
                value={search}
                placeholder="Search wholesale lots by name, fabric, or style..."
                onChange={(q) => {
                  setSearch(q);
                  setCurrentPage(1);
                }}
              />
            </div>

            <div className="flex items-center justify-between w-full md:w-auto gap-4">
              {/* Mobile Filter Button */}
              <button
                onClick={() => setMobileFilterOpen(true)}
                className="md:hidden flex items-center gap-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold px-3 py-2 rounded-lg transition"
              >
                <SlidersHorizontal size={14} /> Filters
              </button>

              <span className="text-xs text-gray-500 font-medium hidden sm:inline">
                Showing <span className="font-bold text-gray-900">{products.length}</span> of {totalProducts} lots
              </span>

              <ProductSort
                value={sortBy}
                onChange={(s) => {
                  setSortBy(s);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>

          {/* Active Filters Bar */}
          {(selectedCategory || selectedSize || selectedColor || minPrice || maxPrice || search) && (
            <div className="flex flex-wrap items-center gap-2 mb-6 text-xs">
              <span className="text-gray-400 font-medium">Active filters:</span>
              {search && (
                <span className="badge badge-purple flex items-center gap-1">
                  Search: "{search}"
                  <X size={12} className="cursor-pointer" onClick={() => setSearch('')} />
                </span>
              )}
              {selectedCategory && (
                <span className="badge badge-blue flex items-center gap-1">
                  Category: {categories.find((c) => String(c.id) === selectedCategory)?.name || selectedCategory}
                  <X size={12} className="cursor-pointer" onClick={() => setSelectedCategory('')} />
                </span>
              )}
              {selectedSize && (
                <span className="badge badge-yellow flex items-center gap-1">
                  Size: {selectedSize}
                  <X size={12} className="cursor-pointer" onClick={() => setSelectedSize('')} />
                </span>
              )}
              {selectedColor && (
                <span className="badge badge-green flex items-center gap-1">
                  Color: {selectedColor}
                  <X size={12} className="cursor-pointer" onClick={() => setSelectedColor('')} />
                </span>
              )}
              {(minPrice || maxPrice) && (
                <span className="badge badge-gray flex items-center gap-1">
                  Price: ৳{minPrice || 0} – ৳{maxPrice || '∞'}
                  <X
                    size={12}
                    className="cursor-pointer"
                    onClick={() => {
                      setMinPrice('');
                      setMaxPrice('');
                    }}
                  />
                </span>
              )}
              <button
                onClick={handleResetFilters}
                className="text-primary-600 hover:underline font-semibold ml-2"
              >
                Clear all
              </button>
            </div>
          )}

          {error && <Alert type="error" message={error} className="mb-6" />}

          {/* Layout: Sidebar + Product Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {/* Desktop Filter Sidebar */}
            <div className="hidden md:block md:col-span-1">
              <ProductFilters
                categories={categories}
                selectedCategory={selectedCategory}
                selectedSize={selectedSize}
                selectedColor={selectedColor}
                minPrice={minPrice}
                maxPrice={maxPrice}
                onSelectCategory={(catId) => {
                  setSelectedCategory(catId);
                  setCurrentPage(1);
                }}
                onSelectSize={(sz) => {
                  setSelectedSize(sz);
                  setCurrentPage(1);
                }}
                onSelectColor={(clr) => {
                  setSelectedColor(clr);
                  setCurrentPage(1);
                }}
                onPriceChange={(min, max) => {
                  setMinPrice(min);
                  setMaxPrice(max);
                  setCurrentPage(1);
                }}
                onResetFilters={handleResetFilters}
              />
            </div>

            {/* Product Grid Area */}
            <div className="md:col-span-3">
              <ProductGrid
                products={products}
                loading={loading}
                onResetFilters={handleResetFilters}
                renderItem={(product) => (
                  <WholesaleProductCard
                    key={product.id}
                    product={product}
                    onQuickView={handleOpenQuickView}
                  />
                )}
              />

              {/* Pagination */}
              <ProductPagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(p) => setCurrentPage(p)}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── Mobile Filter Drawer Modal ── */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative ml-auto w-full max-w-xs bg-white h-full p-6 overflow-y-auto z-10 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
              <h3 className="font-bold text-gray-900 text-sm">Wholesale Filters</h3>
              <button
                onClick={() => setMobileFilterOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg"
                aria-label="Close filters"
              >
                <X size={18} />
              </button>
            </div>
            <ProductFilters
              categories={categories}
              selectedCategory={selectedCategory}
              selectedSize={selectedSize}
              selectedColor={selectedColor}
              minPrice={minPrice}
              maxPrice={maxPrice}
              onSelectCategory={(catId) => {
                setSelectedCategory(catId);
                setCurrentPage(1);
                setMobileFilterOpen(false);
              }}
              onSelectSize={(sz) => {
                setSelectedSize(sz);
                setCurrentPage(1);
                setMobileFilterOpen(false);
              }}
              onSelectColor={(clr) => {
                setSelectedColor(clr);
                setCurrentPage(1);
                setMobileFilterOpen(false);
              }}
              onPriceChange={(min, max) => {
                setMinPrice(min);
                setMaxPrice(max);
                setCurrentPage(1);
                setMobileFilterOpen(false);
              }}
              onResetFilters={() => {
                handleResetFilters();
                setMobileFilterOpen(false);
              }}
            />
          </div>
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

                {/* Size Selection */}
                {quickViewProduct.availableSizes?.length > 0 && (
                  <div className="mb-3">
                    <label className="label text-[10px] uppercase font-bold text-gray-500">
                      Select Size
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {quickViewProduct.availableSizes.map((sz) => (
                        <button
                          key={sz}
                          onClick={() => setModalSize(sz)}
                          className={`text-xs px-2.5 py-1 rounded-lg border font-semibold transition ${
                            modalSize === sz
                              ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                              : 'bg-white text-gray-700 border-gray-200 hover:border-primary-300'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Color Selection */}
                {quickViewProduct.availableColors?.length > 0 && (
                  <div className="mb-3">
                    <label className="label text-[10px] uppercase font-bold text-gray-500">
                      Select Color: <span className="text-gray-900">{modalColor}</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {quickViewProduct.availableColors.map((clr) => (
                        <button
                          key={clr}
                          onClick={() => setModalColor(clr)}
                          className={`text-xs px-2.5 py-1 rounded-full border transition ${
                            modalColor === clr
                              ? 'bg-gray-900 text-white border-gray-900 font-bold'
                              : 'bg-gray-100 text-gray-700 border-transparent hover:bg-gray-200'
                          }`}
                        >
                          {clr}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Stock Indicator */}
                <div className="mb-3 text-xs">
                  {isModalOutOfStock ? (
                    <span className="text-red-600 font-bold flex items-center gap-1">
                      ● Available inventory ({modalStock}) is less than MOQ ({modalMoq})
                    </span>
                  ) : (
                    <span className="text-blue-700 font-semibold flex items-center gap-1">
                      ● Ready stock: <span className="font-bold">{modalStock} units</span>
                    </span>
                  )}
                </div>

                {/* Bulk Quantity Selector */}
                {!isModalOutOfStock && (
                  <div className="mb-4">
                    <label className="label text-[10px] uppercase font-bold text-gray-500">
                      Order Quantity (Min {modalMoq} units)
                    </label>
                    <BulkQuantitySelector
                      quantity={modalQty}
                      moq={modalMoq}
                      maxStock={modalStock}
                      onChange={(q) => setModalQty(q)}
                    />
                  </div>
                )}

                {modalCartError && (
                  <Alert type="error" message={modalCartError} className="mb-3 text-xs" />
                )}
              </div>

              {/* Add to Wholesale Cart */}
              <div className="space-y-3 pt-3 border-t border-gray-100">
                <Button
                  variant={modalAddedNotice ? 'success' : isModalOutOfStock ? 'outline' : 'primary'}
                  disabled={isModalOutOfStock}
                  onClick={handleModalAddToCart}
                  fullWidth
                  className="py-3 text-xs font-bold"
                >
                  {modalAddedNotice ? (
                    <>
                      <Check size={16} /> Added to Wholesale Cart!
                    </>
                  ) : isModalOutOfStock ? (
                    'Stock < MOQ'
                  ) : (
                    <>
                      <ShoppingCart size={16} /> Add {modalQty} to Wholesale Cart ({formatPrice(quickViewProduct.wholesalePrice * modalQty)})
                    </>
                  )}
                </Button>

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
