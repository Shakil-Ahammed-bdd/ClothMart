// frontend/src/features/retail/pages/RetailProductDetailsPage.jsx
// Complete 3-column Retail Product Details Page (/shop/retail/:slug) inspired by YUSHA UX patterns:
// Left: Gallery + Zoom Modal | Middle: Price, Variants, Stock, Cart/BuyNow/WhatsApp/Call | Right: More Products
// Below: Frequently Bought Together + 3 Tabs (Description, Size Guide, Customer Reviews)

import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  ChevronLeft,
  ShoppingCart,
  Zap,
  Heart,
  Truck,
  RefreshCw,
  ShieldCheck,
  Check,
  AlertCircle,
  Maximize2,
  Ruler,
  Plus,
  Minus,
  Star,
  MessageCircle,
  Phone,
  CheckCircle2,
  Sparkles,
  Info,
} from 'lucide-react';
import * as retailService from '../services/retailService.js';
import RetailProductCard from '../components/RetailProductCard.jsx';
import ProductReviewsSection from '../../products/components/ProductReviewsSection.jsx';
import ProductImageLightbox from '../../products/components/ProductImageLightbox.jsx';
import Loader from '../../../components/common/Loader.jsx';
import Button from '../../../components/common/Button.jsx';
import Modal from '../../../components/common/Modal.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { PRODUCT_IMAGE_PLACEHOLDER, getProductDisplayImageUrl, getProductImageUrl } from '../../../utils/productImage.js';
import { useCart } from '../../../context/CartContext.jsx';
import { useWishlist } from '../../../context/WishlistContext.jsx';

const WHATSAPP_NUM = '8801516520790';
const PHONE_NUM = '+8801516520790';
const DISPLAY_PHONE = '01516520790';

const COLOR_MAP = {
  red: '#DC2626',
  crimson: '#B91C1C',
  maroon: '#7F1D1D',
  white: '#FFFFFF',
  ivory: '#FFFFF0',
  cream: '#FEF3C7',
  'cream gold': '#FDE68A',
  black: '#111827',
  charcoal: '#374151',
  gray: '#6B7280',
  grey: '#6B7280',
  blue: '#2563EB',
  navy: '#1E3A8A',
  'sky blue': '#38BDF8',
  'baby blue': '#93C5FD',
  pink: '#EC4899',
  'pastel pink': '#F9A8D4',
  'soft pink': '#FBCFE8',
  'blush pink': '#FDA4AF',
  rose: '#F43F5E',
  green: '#16A34A',
  olive: '#65A30D',
  mint: '#6EE7B7',
  yellow: '#EAB308',
  mustard: '#CA8A04',
  orange: '#EA580C',
  purple: '#9333EA',
  lavender: '#C4B5FD',
  brown: '#78350F',
  beige: '#E7E5E4',
};

function getColorSwatchHex(colorName = '') {
  const key = String(colorName).trim().toLowerCase();
  if (COLOR_MAP[key]) return COLOR_MAP[key];
  for (const [name, hex] of Object.entries(COLOR_MAP)) {
    if (key.includes(name)) return hex;
  }
  return null;
}

export default function RetailProductDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addRetailItem, addRetailItems } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeImage, setActiveImage] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);

  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [qty, setQty] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const addedTimerRef = useRef(null);
  useEffect(() => () => { if (addedTimerRef.current) clearTimeout(addedTimerRef.current); }, []);
  const [cartError, setCartError] = useState('');
  const [buyingNow, setBuyingNow] = useState(false);

  // Frequently Bought Together state
  const [fbtSelected, setFbtSelected] = useState({});
  const [fbtAdding, setFbtAdding] = useState(false);
  const [fbtNotice, setFbtNotice] = useState('');

  // Tabs: 'description' | 'sizeGuide' | 'reviews'
  const [activeTab, setActiveTab] = useState('description');
  const [relatedPage, setRelatedPage] = useState(0);

  // Dedicated Related Products section (below Customer Reviews)
  const [bottomRelatedProducts, setBottomRelatedProducts] = useState([]);
  const [loadingBottomRelated, setLoadingBottomRelated] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug]);

  useEffect(() => {
    let cancelled = false;

    async function loadBottomRelated(currentProduct) {
      const fallback = Array.isArray(currentProduct.relatedProducts)
        ? currentProduct.relatedProducts
        : [];
      const dedupeAndSort = (items) => {
        const seen = new Set();
        const result = [];
        for (const item of items) {
          if (!item || item.id === currentProduct.id || item.slug === currentProduct.slug) continue;
          if (seen.has(item.id)) continue;
          if (item.isActive === false) continue;
          seen.add(item.id);
          result.push(item);
        }
        return result
          .sort((a, b) => {
            const aSame = a.categoryId === currentProduct.categoryId ? 1 : 0;
            const bSame = b.categoryId === currentProduct.categoryId ? 1 : 0;
            return bSame - aSame;
          })
          .slice(0, 8);
      };

      if (!currentProduct.categoryId) {
        if (!cancelled) setBottomRelatedProducts(dedupeAndSort(fallback));
        return;
      }

      try {
        setLoadingBottomRelated(true);
        const res = await retailService.getRetailProducts({
          categoryId: currentProduct.categoryId,
          limit: 9,
        });
        const sameCategory = res.data?.products || [];
        const merged = dedupeAndSort([...sameCategory, ...fallback]);
        if (!cancelled) setBottomRelatedProducts(merged);
      } catch {
        if (!cancelled) setBottomRelatedProducts(dedupeAndSort(fallback));
      } finally {
        if (!cancelled) setLoadingBottomRelated(false);
      }
    }

    async function loadProduct() {
      const cached = retailService.getCachedRetailProductBySlug(slug)?.data || null;
      try {
        if (cached) {
          setProduct(cached);
          setActiveImage(getProductImageUrl(cached.images));
          const cVariants = cached.variants || [];
          const cFirst = cVariants.find((v) => v.stock > 0) || cVariants[0];
          setSelectedSize(cFirst?.size || '');
          setSelectedColor(cFirst?.color || '');
          setLoading(false);
          loadBottomRelated(cached);
        } else {
          setLoading(true);
        }
        setError('');
        const res = await retailService.getRetailProductBySlug(slug);
        if (cancelled) return;
        const data = res.data;
        setProduct(data);
        setActiveImage(getProductImageUrl(data.images));

        const variants = data.variants || [];
        const firstInStock = variants.find((v) => v.stock > 0) || variants[0];
        setSelectedSize(firstInStock?.size || '');
        setSelectedColor(firstInStock?.color || '');
        setQty(1);
        setActiveTab('description');
        setRelatedPage(0);
        setFbtNotice('');

        // Pre-select main + available complementary products
        const initSel = { [data.id]: true };
        for (const fbt of data.fbtProducts || []) {
          if ((fbt.variants || []).some((v) => v.stock > 0)) {
            initSel[fbt.id] = true;
          }
        }
        setFbtSelected(initSel);

        try {
          const key = 'clothmart_recently_viewed';
          const prev = JSON.parse(localStorage.getItem(key) || '[]');
          const next = [data.id, ...prev.filter((id) => id !== data.id)].slice(0, 8);
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // ignore
        }

        // Load related products non-blockingly so main details render immediately
        loadBottomRelated(data);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Unable to load product details.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    if (slug) loadProduct();

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) return <Loader message="Loading product details..." />;

  if (error || !product) {
    return (
      <div className="container-page py-16 text-center">
        <div className="card p-8 max-w-md mx-auto">
          <AlertCircle size={40} className="mx-auto text-red-500 mb-3" />
          <h2 className="text-xl font-bold mb-2">Product Not Found</h2>
          <p className="text-sm text-gray-500 mb-6">{error || 'This product is currently unavailable.'}</p>
          <Link to="/shop/retail">
            <Button variant="primary">Back to Retail Store</Button>
          </Link>
        </div>
      </div>
    );
  }

  const variants = product.variants || [];
  const availableSizes = [...new Set(variants.map((v) => v.size))];
  const availableColors = [...new Set(variants.map((v) => v.color))];
  const activeVariant = variants.find((v) => v.size === selectedSize && v.color === selectedColor);
  const isPreOrder = Boolean(product.isPreOrder);
  const preOrderOpen = isPreOrder && Boolean(product.preOrderOpen);
  const currentStock = isPreOrder
    ? (product.preOrderRemaining !== null && product.preOrderRemaining !== undefined
        ? Number(product.preOrderRemaining)
        : 9999)
    : activeVariant?.stock || 0;
  const isOutOfStock = isPreOrder
    ? !activeVariant || !preOrderOpen || currentStock <= 0
    : !activeVariant || currentStock <= 0;
  const wishlisted = isWishlisted(product.id);

  const retailDiscPct = Number(product.retailDiscountPct || 0);
  const hasDiscount = retailDiscPct > 0 && product.basePrice && Number(product.basePrice) > Number(product.retailPrice);

  const details = product.details && typeof product.details === 'object' ? product.details : {};
  const prodDetailsTable = details.productDetails || {};
  const featuresList = Array.isArray(details.features) ? details.features : [];
  const measurementsList = Array.isArray(details.measurements) ? details.measurements : [];
  const careList = Array.isArray(details.careInstructions) ? details.careInstructions : [];
  const sizeGuideRows = Array.isArray(details.sizeGuide)
    ? details.sizeGuide
    : Array.isArray(product.category?.sizeGuide)
    ? product.category.sizeGuide
    : [];

  const fbtProducts = product.fbtProducts || [];
  const relatedProducts = product.relatedProducts || [];

  const buildCartPayload = () => ({
    productId: product.id,
    variantId: activeVariant.id,
    name: product.name,
    slug: product.slug,
    size: activeVariant.size,
    color: activeVariant.color,
    price: product.retailPrice,
    quantity: qty,
    stock: currentStock,
    isPreOrder,
    preOrderExpectedArrival: product.preOrderExpectedArrival || null,
    preOrderEstimatedDelivery: product.preOrderEstimatedDelivery || null,
    imageUrl: activeImage || '',
  });

  const handleAddToCart = () => {
    setCartError('');
    if (isOutOfStock) {
      setCartError('Selected size & color combination is currently out of stock.');
      return;
    }
    // Instant optimistic button feedback (zero wait for backend API)
    setAddedNotice(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => setAddedNotice(false), 1600);

    // Sync reservation asynchronously in background queue; roll back UI feedback on error
    Promise.resolve(addRetailItem(buildCartPayload())).catch((err) => {
      setAddedNotice(false);
      setCartError(err.response?.data?.message || err.message || 'Could not reserve stock.');
    });
  };

  const handleBuyNow = async () => {
    if (buyingNow) return;
    setCartError('');
    if (isOutOfStock) {
      setCartError('Selected size & color combination is currently out of stock.');
      return;
    }
    try {
      setBuyingNow(true);
      const payload = buildCartPayload();
      sessionStorage.setItem('clothmart_buy_now', JSON.stringify(payload));
      navigate('/checkout?mode=buynow');
    } catch (err) {
      setCartError(err.response?.data?.message || err.message || 'Could not prepare direct checkout.');
    } finally {
      setBuyingNow(false);
    }
  };

  const whatsappMessage = [
    `Hello ClothMart, I want to inquire/order:`,
    `Product: ${product.name}`,
    `URL: ${window.location.href}`,
    `Size: ${selectedSize || 'N/A'}`,
    `Color: ${selectedColor || 'N/A'}`,
    `Quantity: ${qty}`,
    `Displayed Price: ${formatPrice(product.retailPrice)} each`,
  ].join('\n');
  const whatsappHref = `https://wa.me/${WHATSAPP_NUM}?text=${encodeURIComponent(whatsappMessage)}`;

  // FBT calculations (no invented discounts)
  const fbtAllItems = [product, ...fbtProducts];
  const fbtCheckedItems = fbtAllItems.filter((item) => fbtSelected[item.id]);
  const fbtTotal = fbtCheckedItems.reduce((sum, item) => sum + Number(item.retailPrice || 0), 0);

  const handleAddFbtToCart = async () => {
    setFbtNotice('');
    if (fbtCheckedItems.length === 0) return;
    const toAdd = [];
    for (const item of fbtCheckedItems) {
      if (item.id === product.id) {
        if (isOutOfStock) {
          setFbtNotice(`"${product.name}" selected variant is out of stock.`);
          return;
        }
        toAdd.push({ ...buildCartPayload(), quantity: 1 });
      } else {
        const v = (item.variants || []).find((x) => x.stock > 0);
        if (!v) {
          setFbtNotice(`"${item.name}" is currently out of stock.`);
          return;
        }
        toAdd.push({
          productId: item.id,
          variantId: v.id,
          name: item.name,
          slug: item.slug,
          size: v.size,
          color: v.color,
          price: item.retailPrice,
          quantity: 1,
          stock: v.stock,
          imageUrl: getProductImageUrl(item.images),
        });
      }
    }
    try {
      setFbtAdding(true);
      await addRetailItems(toAdd);
      setFbtNotice(`Added ${toAdd.length} selected item(s) to your cart.`);
    } catch (err) {
      setFbtNotice(err.response?.data?.message || err.message || 'Could not add selected items.');
    } finally {
      setFbtAdding(false);
    }
  };

  const detailRows = [
    ['Product Type', prodDetailsTable.productType],
    ['Total Pieces', prodDetailsTable.totalPieces],
    ['Material', prodDetailsTable.material],
    ['Color', prodDetailsTable.color || availableColors.join(', ')],
    ['Design', prodDetailsTable.design],
    ['Gender', prodDetailsTable.gender],
    ['Sleeves', prodDetailsTable.sleeves],
    ['Season', prodDetailsTable.season],
    ['Suitable For', prodDetailsTable.suitableFor],
    ['Size Label', prodDetailsTable.sizeLabel],
    ['Approximate Baby Weight', prodDetailsTable.approxBabyWeight],
  ].filter(([, val]) => Boolean(val));

  return (
    <div className="bg-gray-50 min-h-screen py-6 sm:py-8">
      <div className="container-page max-w-7xl">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-xs text-gray-500 mb-5 overflow-x-auto whitespace-nowrap">
          <Link to="/shop/retail" className="hover:text-primary-600 font-medium">Home</Link>
          <ChevronRight size={13} />
          <Link to="/shop/retail" className="hover:text-primary-600 font-medium">Products</Link>
          {product.category?.name && (
            <>
              <ChevronRight size={13} />
              <span className="text-gray-600">{product.category.name}</span>
            </>
          )}
        </nav>

        {/* ── Main PDP Layout: Left/Middle Unified Card (9 cols) + Right More Products (3 cols) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-9 bg-white border border-gray-200 rounded-2xl p-4 sm:p-6 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* LEFT: Product Gallery */}
              <div className="md:col-span-6">
                <div
                  className="relative aspect-square rounded-xl overflow-hidden bg-gray-50 border border-gray-100 cursor-zoom-in group"
                  onClick={() => setZoomOpen(true)}
                >
                  <img
                    src={activeImage || PRODUCT_IMAGE_PLACEHOLDER}
                    onError={(e) => { e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER; }}
                    alt={product.name}
                    className="w-full h-full object-contain object-center transition-transform duration-300 group-hover:scale-105"
                  />
                  {hasDiscount && (
                    <span className="absolute top-3 left-3 bg-primary-600 text-white text-xs font-black px-2.5 py-1 rounded-full shadow">
                      -{Math.round(retailDiscPct)}% OFF
                    </span>
                  )}
                  <span className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-white/95 text-gray-800 text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded shadow-sm border border-gray-200">
                    {activeVariant?.sku || `CM-${product.id}`}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setZoomOpen(true); }}
                    aria-label="Fullscreen preview"
                    className="absolute bottom-3 right-3 bg-white/95 hover:bg-white text-gray-700 p-2 rounded-lg shadow-sm border border-gray-200 transition"
                  >
                    <Maximize2 size={14} />
                  </button>
                </div>

                {product.images?.length > 1 && (
                  <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
                    {product.images.map((img) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setActiveImage(img.url)}
                        className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition ${
                          activeImage === img.url ? 'border-primary-600' : 'border-gray-200 hover:border-gray-400'
                        }`}
                      >
                        <img src={img.url || PRODUCT_IMAGE_PLACEHOLDER} onError={(e) => { e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER; }} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* MIDDLE: Product Info & Purchase Actions */}
              <div className="md:col-span-6 space-y-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-gray-900 leading-snug">{product.name}</h1>
                  <p className="text-xs text-gray-400 mt-1 font-mono">
                    {activeVariant?.sku || `CM-${product.id}`}
                  </p>
                </div>

                {/* Price */}
                <div className="flex items-baseline gap-2.5 flex-wrap pb-3 border-b border-gray-100">
                  <span className="text-2xl sm:text-3xl font-extrabold text-primary-600">{formatPrice(product.retailPrice)}</span>
                  {hasDiscount && (
                    <>
                      <span className="text-sm text-gray-400 line-through">{formatPrice(product.basePrice)}</span>
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        Save {Math.round(retailDiscPct)}%
                      </span>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('reviews')}
                    className="ml-auto inline-flex items-center gap-1 text-xs text-gray-500 hover:text-primary-600"
                  >
                    <Star size={13} className={product.reviewCount > 0 ? 'text-amber-400 fill-amber-400' : 'text-gray-300'} />
                    {product.reviewCount > 0
                      ? `${Number(product.averageRating).toFixed(1)} (${product.reviewCount})`
                      : 'Reviews'}
                  </button>
                </div>

                {/* Color Swatches */}
                {availableColors.length > 0 && (
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-xs font-semibold text-gray-700 min-w-[52px]">Color:</span>
                    <div className="flex flex-wrap gap-2 items-center">
                      {availableColors.map((col) => {
                        const swatchHex = getColorSwatchHex(col);
                        const isSelected = selectedColor === col;
                        return swatchHex ? (
                          <button
                            key={col}
                            type="button"
                            title={col}
                            aria-label={`Color ${col}`}
                            onClick={() => { setSelectedColor(col); setQty(1); }}
                            style={{ backgroundColor: swatchHex }}
                            className={`w-8 h-8 rounded-lg border-2 transition shadow-sm ${
                              isSelected ? 'border-primary-600 ring-2 ring-primary-200 scale-105' : 'border-gray-300 hover:border-gray-500'
                            }`}
                          />
                        ) : (
                          <button
                            key={col}
                            type="button"
                            onClick={() => { setSelectedColor(col); setQty(1); }}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition ${
                              isSelected
                                ? 'bg-primary-600 text-white border-primary-600'
                                : 'bg-white text-gray-700 border-gray-300 hover:border-primary-500'
                            }`}
                          >
                            {col}
                          </button>
                        );
                      })}
                      <span className="text-xs text-gray-500 ml-1">{selectedColor}</span>
                    </div>
                  </div>
                )}

                {/* Size Selector + Size Guide */}
                {availableSizes.length > 0 && (
                  <div className="flex items-start gap-3 flex-wrap">
                    <span className="text-xs font-semibold text-gray-700 min-w-[52px] pt-1.5">Size:</span>
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      {availableSizes.map((sz) => {
                        const match = variants.find((v) => v.size === sz && (!selectedColor || v.color === selectedColor));
                        const out = !match || match.stock <= 0;
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => { setSelectedSize(sz); setQty(1); }}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition ${
                              selectedSize === sz
                                ? 'bg-gray-900 text-white border-gray-900'
                                : out
                                ? 'bg-gray-100 text-gray-400 border-gray-200 line-through'
                                : 'bg-white text-gray-700 border-gray-300 hover:border-gray-900'
                            }`}
                          >
                            {sz}
                          </button>
                        );
                      })}
                      {sizeGuideRows.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('sizeGuide');
                            document.getElementById('pdp-tabs')?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-gray-700 hover:text-primary-600 underline underline-offset-2 ml-1"
                        >
                          <Ruler size={13} /> Size Guide
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Quantity Stepper + Live Stock */}
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-gray-700 min-w-[52px]">Quantity:</span>
                  <div className="inline-flex items-center border border-gray-300 rounded-md bg-white">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      disabled={qty <= 1 || isOutOfStock}
                      className="px-2.5 py-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-40"
                      aria-label="Decrease quantity"
                    >
                      <Minus size={13} />
                    </button>
                    <span className="w-9 text-center text-sm font-semibold">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(currentStock, q + 1))}
                      disabled={qty >= currentStock || isOutOfStock}
                      className="px-2.5 py-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                  <span className={`text-xs font-semibold ${isOutOfStock ? 'text-red-600' : product.isPreOrder ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {product.isPreOrder
                      ? product.preOrderOpen
                        ? product.preOrderRemaining !== null
                          ? `Pre-Order Open • ${product.preOrderRemaining} left`
                          : 'Pre-Order Open'
                        : 'Pre-Order Closed'
                      : isOutOfStock
                      ? 'Out of stock'
                      : `${currentStock} in stock`}
                  </span>
                </div>

                {product.isPreOrder && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                    <div className="flex items-center gap-2 font-black uppercase tracking-wide text-amber-800">
                      <span className="px-2 py-0.5 rounded bg-amber-500 text-white text-[10px]">PRE-ORDER</span>
                      Advance Order Notice
                    </div>
                    {product.preOrderExpectedArrival && (
                      <p>Expected Arrival: <strong>{new Date(product.preOrderExpectedArrival).toLocaleDateString()}</strong></p>
                    )}
                    {product.preOrderEstimatedDelivery && (
                      <p>Estimated Delivery: <strong>{product.preOrderEstimatedDelivery}</strong></p>
                    )}
                    {product.preOrderDescription && (
                      <p className="text-amber-900">{product.preOrderDescription}</p>
                    )}
                    <p className="text-[11px] text-amber-800">
                      This is an advance order placed with Cash on Delivery. Your item will be dispatched once stock arrives.
                    </p>
                  </div>
                )}

                {cartError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                    <AlertCircle size={15} /> {cartError}
                  </div>
                )}

                {/* 2x2 Action Buttons matching Reference Image 3 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={handleAddToCart}
                    className={`w-full py-3 px-4 rounded-lg text-xs font-bold uppercase tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 ease-out shadow-sm hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none ${
                      addedNotice
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-primary-600 hover:bg-primary-700 text-white'
                    }`}
                  >
                    {addedNotice ? <><Check size={15} /> Added To Cart</> : product.isPreOrder ? <><ShoppingCart size={15} /> Pre-Order Now</> : <><ShoppingCart size={15} /> Add To Cart</>}
                  </button>
                  <button
                    type="button"
                    disabled={isOutOfStock || buyingNow}
                    onClick={handleBuyNow}
                    className="w-full py-3 px-4 rounded-lg bg-[#0B1F22] hover:bg-gray-900 text-white text-xs font-bold uppercase tracking-wide inline-flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 ease-out shadow-sm hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none"
                  >
                    <Zap size={15} /> {buyingNow ? 'Preparing...' : 'Buy Now'}
                  </button>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 px-3 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 active:scale-[0.98]"
                  >
                    <MessageCircle size={15} /> Order On WhatsApp
                  </a>
                  <a
                    href={`tel:${PHONE_NUM}`}
                    className="w-full py-2.5 px-3 rounded-lg bg-[#1E40AF] hover:bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 active:scale-[0.98]"
                  >
                    <Phone size={15} /> Call For Order ({DISPLAY_PHONE})
                  </a>
                </div>

                {/* Brand & Wishlist Row */}
                <div className="flex items-center gap-3 pt-1">
                  <div className="inline-flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-gray-600 bg-gray-50/70">
                    <span>Brand:</span>
                    <span className="font-bold text-primary-600">ClothMart</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id, product)}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                    className={`inline-flex items-center gap-1.5 border rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      wishlisted
                        ? 'bg-primary-50 border-primary-300 text-primary-600'
                        : 'bg-white border-gray-200 text-gray-600 hover:text-primary-600'
                    }`}
                  >
                    <Heart size={14} className={wishlisted ? 'fill-primary-600' : ''} />
                    {wishlisted ? 'Saved' : 'Wishlist'}
                  </button>
                </div>

                {/* Compact Guarantees */}
                <div className="pt-3 border-t border-gray-100 grid grid-cols-3 gap-2 text-[11px] text-gray-500">
                  <div className="flex items-center gap-1"><Truck size={13} className="text-primary-600 shrink-0" /> Nationwide COD</div>
                  <div className="flex items-center gap-1"><RefreshCw size={13} className="text-primary-600 shrink-0" /> 7-Day Exchange</div>
                  <div className="flex items-center gap-1"><ShieldCheck size={13} className="text-primary-600 shrink-0" /> Quality Checked</div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: More Products with < > Pager */}
          <aside className="lg:col-span-3 bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <div>
                <h2 className="text-sm font-bold text-gray-900">More Products</h2>
                <div className="mt-1 h-0.5 w-10 bg-gray-900 rounded-full" />
              </div>
              {relatedProducts.length > 4 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRelatedPage((p) => Math.max(0, p - 1))}
                    disabled={relatedPage === 0}
                    aria-label="Previous more products"
                    className="p-1 rounded border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRelatedPage((p) =>
                        (p + 1) * 4 < relatedProducts.length ? p + 1 : p
                      )
                    }
                    disabled={(relatedPage + 1) * 4 >= relatedProducts.length}
                    aria-label="Next more products"
                    className="p-1 rounded border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              )}
            </div>
            {relatedProducts.length === 0 ? (
              <p className="text-xs text-gray-500">Explore more apparel in our store.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                {relatedProducts.slice(relatedPage * 4, relatedPage * 4 + 4).map((rel) => {
                  const img = getProductDisplayImageUrl(rel.images);
                  const relHasDisc = Number(rel.retailDiscountPct) > 0 && Number(rel.basePrice) > Number(rel.retailPrice);
                  return (
                    <Link
                      key={rel.id}
                      to={`/shop/retail/${rel.slug}`}
                      className="flex items-center gap-3 p-2 rounded-xl border border-gray-100 hover:border-primary-300 hover:bg-primary-50/20 transition group"
                    >
                      <img src={img} onError={(e) => { e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER; }} alt={rel.name} className="w-16 h-16 rounded-lg object-cover shrink-0 bg-gray-100" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-900 group-hover:text-primary-600 line-clamp-2">{rel.name}</p>
                        <div className="flex items-baseline gap-1.5 mt-1">
                          <span className="text-xs font-bold text-primary-600">{formatPrice(rel.retailPrice)}</span>
                          {relHasDisc && (
                            <span className="text-[10px] text-gray-400 line-through">{formatPrice(rel.basePrice)}</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </aside>
        </div>

        {/* ── Frequently Bought Together ── */}
        {fbtProducts.length > 0 && (
          <section className="mt-8 bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm">
            <h2 className="text-lg font-black text-gray-900 mb-4">Frequently Bought Together</h2>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex flex-wrap items-center gap-4">
                {fbtAllItems.map((item, idx) => {
                  const img = getProductDisplayImageUrl(item.images);
                  const checked = Boolean(fbtSelected[item.id]);
                  return (
                    <div key={item.id} className="flex items-center gap-3">
                      {idx > 0 && <span className="text-gray-400 font-bold">+</span>}
                      <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${checked ? 'border-rose-300 bg-rose-50/40' : 'border-gray-200 opacity-60'}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => setFbtSelected((prev) => ({ ...prev, [item.id]: e.target.checked }))}
                          className="rounded text-rose-600"
                        />
                        <img src={img} onError={(e) => { e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER; }} alt={item.name} className="w-12 h-12 rounded-lg object-cover bg-gray-100" />
                        <div className="text-xs max-w-[150px]">
                          <p className="font-bold text-gray-900 line-clamp-1">{item.name}</p>
                          <p className="font-black text-rose-600">{formatPrice(item.retailPrice)}</p>
                        </div>
                      </label>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2 shrink-0">
                <div className="text-sm">
                  <span className="text-gray-500">Combined Total ({fbtCheckedItems.length} items): </span>
                  <span className="text-xl font-black text-gray-900">{formatPrice(fbtTotal)}</span>
                </div>
                <Button
                  variant="primary"
                  disabled={fbtAdding || fbtCheckedItems.length === 0}
                  onClick={handleAddFbtToCart}
                  className="bg-rose-600 hover:bg-rose-700 text-xs"
                >
                  <ShoppingCart size={15} /> {fbtAdding ? 'Adding...' : 'Add Selected Items to Cart'}
                </Button>
                {fbtNotice && <p className="text-xs font-semibold text-emerald-700">{fbtNotice}</p>}
              </div>
            </div>
          </section>
        )}

        {/* ── Product Information Tabs ── */}
        <section id="pdp-tabs" className="mt-8 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="flex border-b border-gray-200 overflow-x-auto">
            {[
              { id: 'description', label: 'Description' },
              { id: 'sizeGuide', label: 'Size Guide' },
              { id: 'reviews', label: `Customer Reviews (${product.reviewCount || 0})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-5 py-3.5 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition ${
                  activeTab === t.id
                    ? 'border-rose-600 text-rose-600 bg-rose-50/40'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-5 sm:p-8">
            {/* TAB 1: DESCRIPTION */}
            {activeTab === 'description' && (
              <div className="space-y-8 text-sm text-gray-700">
                {/* A. Product Overview */}
                <div>
                  <h3 className="text-base font-black text-gray-900 mb-2">Product Overview</h3>
                  <p className="leading-relaxed">{details.overview || product.description || 'Quality apparel crafted for comfort and durability.'}</p>
                </div>

                {/* B. Product Details Table */}
                {detailRows.length > 0 && (
                  <div>
                    <h3 className="text-base font-black text-gray-900 mb-3">Product Details</h3>
                    <div className="overflow-x-auto border border-gray-200 rounded-xl">
                      <table className="w-full text-xs sm:text-sm text-left">
                        <tbody>
                          {detailRows.map(([k, v]) => (
                            <tr key={k} className="border-b last:border-0">
                              <th className="py-2.5 px-4 bg-gray-50 font-bold text-gray-700 w-44 sm:w-56">{k}</th>
                              <td className="py-2.5 px-4 text-gray-800">{v}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* C. Why Choose This Product? */}
                {featuresList.length > 0 && (
                  <div>
                    <h3 className="text-base font-black text-gray-900 mb-3">Why Choose This Product?</h3>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {featuresList.map((feat, i) => (
                        <li key={i} className="flex items-start gap-2.5 p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs sm:text-sm">
                          <CheckCircle2 size={16} className="text-rose-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* D. Product Items and Measurements */}
                {measurementsList.length > 0 && (
                  <div>
                    <h3 className="text-base font-black text-gray-900 mb-3">Product Items &amp; Measurements</h3>
                    <div className="overflow-x-auto border border-gray-200 rounded-xl">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-gray-100 text-gray-700 font-bold">
                          <tr>
                            <th className="py-2.5 px-3">SL</th>
                            <th className="py-2.5 px-3">Item Description</th>
                            <th className="py-2.5 px-3">Quantity</th>
                            <th className="py-2.5 px-3">Length (in)</th>
                            <th className="py-2.5 px-3">Width (in)</th>
                            <th className="py-2.5 px-3">Length (cm)</th>
                            <th className="py-2.5 px-3">Width (cm)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {measurementsList.map((m, idx) => (
                            <tr key={idx} className="border-t">
                              <td className="py-2 px-3 font-semibold">{m.sl ?? idx + 1}</td>
                              <td className="py-2 px-3 font-medium text-gray-900">{m.item}</td>
                              <td className="py-2 px-3">{m.qty}</td>
                              <td className="py-2 px-3">{m.lenIn || '—'}</td>
                              <td className="py-2 px-3">{m.widIn || '—'}</td>
                              <td className="py-2 px-3">{m.lenCm || '—'}</td>
                              <td className="py-2 px-3">{m.widCm || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-gray-500 mt-2 italic">
                      Measurements are approximate and may vary by ±1 inch/cm.
                    </p>
                  </div>
                )}

                {/* E. Care Instructions */}
                {careList.length > 0 && (
                  <div>
                    <h3 className="text-base font-black text-gray-900 mb-3">Care Instructions</h3>
                    <ul className="space-y-1.5 text-xs sm:text-sm">
                      {careList.map((c, idx) => (
                        <li key={idx} className="flex items-center gap-2">
                          <Sparkles size={14} className="text-rose-600 shrink-0" />
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* F. Important Notes */}
                {details.importantNotes && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                    <Info size={16} className="shrink-0 mt-0.5" />
                    <div>
                      <strong className="block mb-0.5">Important Notes</strong>
                      <span>{details.importantNotes}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: SIZE GUIDE (Matches Wholesale MOQ & Size Guide table format) */}
            {activeTab === 'sizeGuide' && (
              <div className="space-y-4 text-xs text-gray-700">
                <p className="font-semibold text-gray-900">
                  {product.category?.name || 'Product'} Sizing &amp; Available Variants
                </p>
                {variants.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse border border-gray-200">
                      <thead>
                        <tr className="bg-gray-50 text-gray-700">
                          <th className="p-2.5 border border-gray-200">Size Label</th>
                          <th className="p-2.5 border border-gray-200">Color</th>
                          <th className="p-2.5 border border-gray-200">SKU</th>
                          <th className="p-2.5 border border-gray-200">Available Stock</th>
                        </tr>
                      </thead>
                      <tbody>
                        {variants.map((v) => (
                          <tr key={v.id} className="hover:bg-gray-50">
                            <td className="p-2.5 border border-gray-200 font-bold">{v.size}</td>
                            <td className="p-2.5 border border-gray-200">{v.color}</td>
                            <td className="p-2.5 border border-gray-200 font-mono">{v.sku}</td>
                            <td className="p-2.5 border border-gray-200 font-semibold">
                              {v.stock} units
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    No variant sizes are attached to this item yet. Please contact ClothMart support on WhatsApp ({DISPLAY_PHONE}) for measurement assistance.
                  </p>
                )}

                {sizeGuideRows.length > 0 && (
                  <>
                    <div className="overflow-x-auto border border-gray-200 rounded-xl max-w-lg pt-1">
                      <table className="w-full text-xs sm:text-sm text-left">
                        <thead className="bg-gray-100 text-gray-700 font-bold">
                          <tr>
                            <th className="py-2.5 px-4">Size Label</th>
                            <th className="py-2.5 px-4">Approx. Baby Weight</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sizeGuideRows.map((row, idx) => (
                            <tr key={idx} className="border-t">
                              <td className="py-2.5 px-4 font-bold text-gray-900">{row.sizeLabel}</td>
                              <td className="py-2.5 px-4">{row.approxWeight}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-gray-500">
                      Age and weight recommendations are approximate. Please check the actual measurements before purchasing.
                    </p>
                  </>
                )}
              </div>
            )}

            {/* TAB 3: CUSTOMER REVIEWS */}
            {activeTab === 'reviews' && (
              <ProductReviewsSection
                productId={product.id}
                productName={product.name}
                embedded
              />
            )}
          </div>
        </section>

        {/* ── Related Products (directly below Customer Reviews) ── */}
        {(loadingBottomRelated || bottomRelatedProducts.length > 0) && (
          <section className="mt-10" aria-labelledby="related-products-heading">
            <div className="flex items-end justify-between mb-5">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600 block">
                  {product.category?.name ? `More in ${product.category.name}` : 'You May Also Like'}
                </span>
                <h2
                  id="related-products-heading"
                  className="text-lg sm:text-xl font-black text-gray-900"
                >
                  Related Products
                </h2>
              </div>
              <Link
                to={
                  product.category?.slug
                    ? `/category/${product.category.slug}`
                    : '/shop/retail'
                }
                className="text-xs font-bold text-primary-600 hover:underline whitespace-nowrap"
              >
                View All →
              </Link>
            </div>

            {loadingBottomRelated && bottomRelatedProducts.length === 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="animate-pulse space-y-2.5">
                    <div className="aspect-[3/4] w-full rounded-lg bg-gray-200" />
                    <div className="h-3.5 w-3/4 rounded bg-gray-200" />
                    <div className="h-3.5 w-1/3 rounded bg-gray-200" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
                {bottomRelatedProducts.map((rel) => (
                  <RetailProductCard key={rel.id} product={rel} />
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Image Zoom Fullscreen Preview Lightbox */}
      <ProductImageLightbox
        isOpen={zoomOpen}
        onClose={() => setZoomOpen(false)}
        images={product.images || []}
        activeIndex={Math.max(0, (product.images || []).findIndex((g) => g.url === activeImage))}
        onSelectIndex={(nextIdxOrFn) => {
          const imgs = product.images || [];
          if (imgs.length === 0) return;
          const currentIdx = Math.max(0, imgs.findIndex((g) => g.url === activeImage));
          const resolvedIdx =
            typeof nextIdxOrFn === 'function' ? nextIdxOrFn(currentIdx) : nextIdxOrFn;
          const target = imgs[resolvedIdx];
          if (target?.url) setActiveImage(target.url);
        }}
        title={product.name}
      />
    </div>
  );
}
