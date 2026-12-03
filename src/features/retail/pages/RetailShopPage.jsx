// frontend/src/features/retail/pages/RetailShopPage.jsx
// Complete Retail Clothing Store page for regular customers.
// Includes search, multi-category filters, price range, size/color selectors,
// sorting, pagination, Quick View details modal, and live Cart integration.

import { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  SlidersHorizontal,
  X,
  Plus,
  Minus,
  ShoppingCart,
  Check,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import * as retailService from '../services/retailService.js';
import RetailProductCard from '../components/RetailProductCard.jsx';
import ProductGrid from '../../products/components/ProductGrid.jsx';
import ProductSearch from '../../products/components/ProductSearch.jsx';
import ProductSort from '../../products/components/ProductSort.jsx';
import ProductFilters from '../../products/components/ProductFilters.jsx';
import ProductPagination from '../../products/components/ProductPagination.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Button from '../../../components/common/Button.jsx';
import Alert from '../../../components/common/Alert.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { useCart } from '../../../context/CartContext.jsx';

export default function RetailShopPage() {
  const { addItem } = useCart();

  // Data states
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filter & Search states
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

  // Mobile filter drawer state
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Quick View / Product Details Modal state
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [modalActiveImage, setModalActiveImage] = useState('');
  const [modalSize, setModalSize] = useState('');
  const [modalColor, setModalColor] = useState('');
  const [modalQty, setModalQty] = useState(1);
  const [modalAddedNotice, setModalAddedNotice] = useState(false);

  // 1. Fetch Categories once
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

  // 2. Fetch Products whenever filter/sort/page changes
  const fetchProducts = useCallback(async () => {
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

      const res = await retailService.getRetailProducts(params);
      const data = res.data;
      setProducts(data.products || []);
      setTotalPages(data.pagination?.totalPages || 1);
      setTotalProducts(data.pagination?.total || 0);
    } catch {
      setError('Unable to load retail clothing catalogue. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory, selectedSize, selectedColor, minPrice, maxPrice, sortBy, currentPage]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Reset all filters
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

  return (
    <div className="bg-gray-50 min-h-screen pb-16">
      {/* ── Page Banner / Header ── */}
      <section className="bg-gradient-to-r from-primary-700 via-primary-800 to-pink-900 text-white py-12 px-4 shadow-sm">
        <div className="container-page text-center max-w-3xl">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-semibold mb-4 text-primary-200">
            <Sparkles size={14} /> Bangladesh Retail Fashion &amp; Apparel
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-3">
            Retail Clothing Collection
          </h1>
          <p className="text-sm sm:text-base text-primary-100 font-normal leading-relaxed">
            Shop premium shirts, denim, traditional wear, and seasonal clothing at regular retail prices with Cash on Delivery across Bangladesh.
          </p>
        </div>
      </section>

      {/* ── Main Store Container ── */}
      <div className="container-page py-8">
        {/* Top Controls: Search Bar & Sort */}
        <div className="card p-4 mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="w-full md:max-w-md">
            <ProductSearch
              value={search}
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
              Showing <span className="font-bold text-gray-900">{products.length}</span> of {totalProducts} items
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

        {/* Error notification if any */}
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
                <RetailProductCard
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

      {/* ── Mobile Filter Drawer Modal ── */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileFilterOpen(false)}
          />
          <div className="relative ml-auto w-full max-w-xs bg-white h-full p-6 overflow-y-auto z-10 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
              <h3 className="font-bold text-gray-900 text-sm">Filters</h3>
              <button
                onClick={() => setMobileFilterOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg"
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
              }}
              onSelectColor={(clr) => {
                setSelectedColor(clr);
                setCurrentPage(1);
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
                  <span className="text-2xl font-black text-primary-700">
                    {formatPrice(quickViewProduct.retailPrice)}
                  </span>
                </div>

                {/* Size Selection */}
                {quickViewProduct.availableSizes?.length > 0 && (
                  <div className="mb-4">
                    <label className="label text-xs uppercase font-bold text-gray-500">
                      Select Size
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {quickViewProduct.availableSizes.map((sz) => (
                        <button
                          key={sz}
                          onClick={() => setModalSize(sz)}
                          className={`text-xs px-3 py-1.5 rounded-lg border font-semibold transition ${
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
                  <div className="mb-4">
                    <label className="label text-xs uppercase font-bold text-gray-500">
                      Select Color: <span className="text-gray-900">{modalColor}</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {quickViewProduct.availableColors.map((clr) => (
                        <button
                          key={clr}
                          onClick={() => setModalColor(clr)}
                          className={`text-xs px-3 py-1 rounded-full border transition ${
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

                {/* Variant Stock Indicator */}
                <div className="mb-4 text-xs">
                  {isModalOutOfStock ? (
                    <span className="text-red-600 font-bold flex items-center gap-1">
                      ● Out of stock for selected combination
                    </span>
                  ) : (
                    <span className="text-green-700 font-semibold flex items-center gap-1">
                      ● In stock: <span className="font-bold">{modalStock} units available</span>
                    </span>
                  )}
                </div>

                {/* Quantity Selector */}
                {!isModalOutOfStock && (
                  <div className="mb-6">
                    <label className="label text-xs uppercase font-bold text-gray-500">
                      Quantity
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="inline-flex items-center border border-gray-300 rounded-lg overflow-hidden bg-white">
                        <button
                          onClick={() => setModalQty(Math.max(1, modalQty - 1))}
                          className="px-3 py-2 text-gray-600 hover:bg-gray-100 transition"
                          disabled={modalQty <= 1}
                        >
                          <Minus size={14} />
                        </button>
                        <span className="px-4 py-2 font-bold text-sm text-gray-900 min-w-[40px] text-center">
                          {modalQty}
                        </span>
                        <button
                          onClick={() => setModalQty(Math.min(modalStock, modalQty + 1))}
                          className="px-3 py-2 text-gray-600 hover:bg-gray-100 transition"
                          disabled={modalQty >= modalStock}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <span className="text-xs text-gray-400">
                        Max {modalStock} per order
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Add to Cart Button & Guarantee */}
              <div className="space-y-3 pt-4 border-t border-gray-100">
                <Button
                  variant={modalAddedNotice ? 'success' : isModalOutOfStock ? 'outline' : 'primary'}
                  disabled={isModalOutOfStock}
                  onClick={handleModalAddToCart}
                  fullWidth
                  className="py-3 text-sm font-bold"
                >
                  {modalAddedNotice ? (
                    <>
                      <Check size={18} /> Added to Cart!
                    </>
                  ) : isModalOutOfStock ? (
                    'Sold Out'
                  ) : (
                    <>
                      <ShoppingCart size={18} /> Add {modalQty} to Cart (৳{(quickViewProduct.retailPrice * modalQty).toLocaleString()})
                    </>
                  )}
                </Button>

                <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1">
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
