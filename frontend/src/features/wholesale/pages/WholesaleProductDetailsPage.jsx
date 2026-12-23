// frontend/src/features/wholesale/pages/WholesaleProductDetailsPage.jsx
// 3-Column YUSHA-inspired Wholesale Product Details Page (/shop/wholesale/:slug)
// matching RetailProductDetailsPage's design system while preserving wholesale MOQ,
// bulk quantity presets, wholesale unit pricing, wholesale discounts, and B2B checkout.

import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  ChevronLeft,
  ShoppingCart,
  Zap,
  Heart,
  Truck,
  ShieldCheck,
  Building2,
  Check,
  AlertCircle,
  Maximize2,
  Ruler,
  MessageCircle,
  Phone,
  Tag,
  Package,
} from 'lucide-react';
import * as wholesaleService from '../services/wholesaleService.js';
import BulkQuantitySelector from '../components/BulkQuantitySelector.jsx';
import WholesaleProductCard from '../components/WholesaleProductCard.jsx';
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

export default function WholesaleProductDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addWholesaleItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loadingRelated, setLoadingRelated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [bulkQty, setBulkQty] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const [cartError, setCartError] = useState('');
  const [activeTab, setActiveTab] = useState('description');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [slug]);

  useEffect(() => {
    let cancelled = false;

    async function loadRelated(currentProduct) {
      try {
        setLoadingRelated(true);
        const relatedRes = await wholesaleService.getWholesaleProducts({
          categoryId: currentProduct.categoryId,
          limit: 9,
        });
        if (cancelled) return;
        const raw = relatedRes.data?.products || [];
        const seen = new Set();
        const filtered = [];
        for (const item of raw) {
          if (!item || item.id === currentProduct.id || item.slug === currentProduct.slug) continue;
          if (seen.has(item.id)) continue;
          if (item.isActive === false) continue;
          seen.add(item.id);
          filtered.push(item);
        }
        filtered.sort((a, b) => {
          const aSame = a.categoryId === currentProduct.categoryId ? 1 : 0;
          const bSame = b.categoryId === currentProduct.categoryId ? 1 : 0;
          return bSame - aSame;
        });
        setRelatedProducts(filtered.slice(0, 8));
      } catch {
        // ignore related load errors
      } finally {
        if (!cancelled) setLoadingRelated(false);
      }
    }

    async function loadProduct() {
      try {
        setLoading(true);
        setError('');
        setRelatedProducts([]);
        const res = await wholesaleService.getWholesaleProductBySlug(slug);
        if (cancelled) return;
        const data = res.data;
        setProduct(data);
        setActiveImgIdx(0);

        const moqVal = parseInt(data.moq, 10) || 1;
        const variants = data.variants || [];
        const firstEligible =
          variants.find((v) => Number(v.stock) >= moqVal) ||
          variants.find((v) => Number(v.stock) > 0) ||
          variants[0];
        setSelectedSize(firstEligible?.size || '');
        setSelectedColor(firstEligible?.color || '');
        setBulkQty(moqVal);
        setActiveTab('description');

        // Load related wholesale products non-blockingly
        loadRelated(data);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to load wholesale product details.');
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

  if (loading) {
    return <Loader message="Loading wholesale lot specifications..." />;
  }

  if (error || !product) {
    return (
      <div className="container-page py-16 text-center">
        <div className="card p-8 max-w-md mx-auto">
          <AlertCircle size={40} className="mx-auto text-red-500 mb-3" />
          <h2 className="text-xl font-bold mb-2">Wholesale Lot Not Found</h2>
          <p className="text-sm text-gray-500 mb-6">{error || 'This wholesale lot is unavailable.'}</p>
          <Link to="/wholesale/shop">
            <Button variant="primary">Return to Wholesale Shop All</Button>
          </Link>
        </div>
      </div>
    );
  }

  const gallery = Array.isArray(product.images) ? product.images : [];
  const activeImgUrl = gallery[activeImgIdx]?.url || gallery[0]?.url || PRODUCT_IMAGE_PLACEHOLDER;

  const moq = parseInt(product.moq, 10) || 1;
  const variants = product.variants || [];
  const uniqueSizes = [...new Set(variants.map((v) => v.size))];
  const uniqueColors = [...new Set(variants.map((v) => v.color))];

  const activeVariant =
    variants.find((v) => v.size === selectedSize && v.color === selectedColor) ||
    variants.find((v) => v.size === selectedSize) ||
    variants[0];

  const currentStock = Number(activeVariant?.stock) || 0;
  const isOutOfStock = !activeVariant || currentStock < moq;
  const wishlisted = isWishlisted(product.id);

  const hasDiscount =
    Number(product.wholesaleDiscountPct) > 0 &&
    Number(product.basePrice) > Number(product.wholesalePrice);

  const handleSizeSelect = (sz) => {
    setSelectedSize(sz);
    const match = variants.find((v) => v.size === sz && v.color === selectedColor);
    if (!match) {
      const firstColorForSize = variants.find((v) => v.size === sz)?.color;
      if (firstColorForSize) setSelectedColor(firstColorForSize);
    }
  };

  const handleColorSelect = (clr) => {
    setSelectedColor(clr);
    const match = variants.find((v) => v.size === selectedSize && v.color === clr);
    if (!match) {
      const firstSizeForColor = variants.find((v) => v.color === clr)?.size;
      if (firstSizeForColor) setSelectedSize(firstSizeForColor);
    }
  };

  const addSelectedLotToCart = async () => {
    setCartError('');
    if (isOutOfStock || !activeVariant) {
      setCartError(`Selected variant does not have enough stock to meet MOQ (${moq} units).`);
      return false;
    }
    if (bulkQty < moq) {
      setCartError(`Minimum Order Quantity (MOQ) is ${moq} units.`);
      return false;
    }
    if (bulkQty > currentStock) {
      setCartError(`Only ${currentStock} units available in stock.`);
      return false;
    }

    try {
      await addWholesaleItem({
        productId: product.id,
        variantId: activeVariant.id,
        name: product.name,
        slug: product.slug,
        size: activeVariant.size,
        color: activeVariant.color,
        price: product.wholesalePrice,
        wholesalePrice: product.wholesalePrice,
        retailPrice: product.retailPrice,
        moq,
        quantity: bulkQty,
        stock: activeVariant.stock,
        imageUrl: getProductImageUrl(product.images),
      });
      return true;
    } catch (err) {
      setCartError(err.response?.data?.message || err.message || 'Could not reserve wholesale stock.');
      return false;
    }
  };

  const handleAddToCart = async () => {
    const ok = await addSelectedLotToCart();
    if (ok) {
      setAddedNotice(true);
      setTimeout(() => setAddedNotice(false), 2000);
    }
  };

  const handleBuyNow = async () => {
    const ok = await addSelectedLotToCart();
    if (ok) {
      navigate('/checkout');
    }
  };

  const whatsappText = encodeURIComponent(
    `Hello ClothMart B2B Team! I would like to place a wholesale order:\n• Lot: ${product.name}\n• Size: ${activeVariant?.size || 'N/A'}\n• Color: ${activeVariant?.color || 'N/A'}\n• Qty: ${bulkQty} units (MOQ ${moq})\n• Unit Price: ${formatPrice(product.wholesalePrice)}\n• Total: ${formatPrice(Number(product.wholesalePrice) * bulkQty)}`
  );

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
      <div className="container-page max-w-7xl pt-6">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-xs text-gray-500 mb-6 flex-wrap">
          <Link to="/shop/wholesale" className="hover:text-primary-600">
            Wholesale Home
          </Link>
          <ChevronRight size={12} />
          <Link to="/wholesale/shop" className="hover:text-primary-600">
            Wholesale Shop All
          </Link>
          {product.category && (
            <>
              <ChevronRight size={12} />
              <Link
                to={`/wholesale/shop?categoryId=${product.category.id}`}
                className="hover:text-primary-600"
              >
                {product.category.name}
              </Link>
            </>
          )}
          <ChevronRight size={12} />
          <span className="text-gray-900 font-semibold truncate max-w-xs">{product.name}</span>
        </nav>

        {/* ── Main 3-Column Wholesale Product Section ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (5 cols): Gallery + Thumbnails + Fullscreen Zoom */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
            <div
              className="relative aspect-square rounded-xl overflow-hidden bg-gray-100 cursor-zoom-in group"
              onClick={() => setZoomOpen(true)}
            >
              <img
                src={activeImgUrl}
                onError={(e) => { e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER; }}
                alt={product.name}
                className="w-full h-full object-contain object-center transition-transform duration-300 group-hover:scale-105"
              />

              {/* Top-left MOQ & Discount Pills */}
              <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 bg-gray-900/90 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow">
                  <Tag size={12} /> MOQ: {moq} units
                </span>
                {hasDiscount && (
                  <span className="bg-primary-600 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg shadow">
                    -{Math.round(Number(product.wholesaleDiscountPct))}% OFF
                  </span>
                )}
              </div>

              {/* Zoom Trigger */}
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setZoomOpen(true); }}
                aria-label="Zoom product image"
                className="absolute bottom-3 right-3 bg-white/90 hover:bg-white text-gray-800 p-2 rounded-xl shadow-md transition"
              >
                <Maximize2 size={16} />
              </button>
            </div>

            {/* Thumbnail Strip */}
            {gallery.length > 1 && (
              <div className="grid grid-cols-5 gap-2.5 mt-3">
                {gallery.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setActiveImgIdx(idx)}
                    className={`aspect-square rounded-lg overflow-hidden border-2 transition ${
                      activeImgIdx === idx
                        ? 'border-primary-600 ring-2 ring-primary-100'
                        : 'border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    <img
                      src={img.url || PRODUCT_IMAGE_PLACEHOLDER}
                      onError={(e) => { e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER; }}
                      alt={`${product.name} ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* MIDDLE COLUMN (5 cols): Wholesale Pricing, MOQ, Variants, Bulk Qty, Actions */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 border border-primary-100">
                    <Building2 size={11} /> B2B Wholesale Lot
                  </span>
                  {product.category?.name && (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                      {product.category.name}
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-gray-900 leading-tight">
                  {product.name}
                </h1>
                <p className="text-xs text-gray-400 mt-1">
                  SKU: <span className="font-mono text-gray-600">{activeVariant?.sku || product.slug}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`p-2.5 rounded-full border transition shrink-0 ${
                  wishlisted
                    ? 'bg-primary-50 border-primary-200 text-primary-600'
                    : 'bg-white border-gray-200 text-gray-500 hover:text-primary-600'
                }`}
              >
                <Heart size={18} className={wishlisted ? 'fill-primary-600' : ''} />
              </button>
            </div>

            {/* Wholesale Pricing Box */}
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-2xl sm:text-3xl font-black text-primary-600">
                  {formatPrice(product.wholesalePrice)}
                </span>
                <span className="text-xs font-semibold text-gray-500">/ unit</span>
                {hasDiscount && (
                  <>
                    <span className="text-sm text-gray-400 line-through">
                      {formatPrice(product.basePrice)}
                    </span>
                    <span className="text-[11px] font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                      Save {Math.round(Number(product.wholesaleDiscountPct))}% Wholesale
                    </span>
                  </>
                )}
              </div>
              <div className="mt-2 pt-2 border-t border-gray-200/80 flex items-center justify-between text-xs">
                <span className="font-semibold text-gray-700">
                  Minimum Order Quantity (MOQ):{' '}
                  <strong className="text-primary-700">{moq} units</strong>
                </span>
                <span className="font-bold text-gray-900">
                  Lot Total: {formatPrice(Number(product.wholesalePrice) * bulkQty)}
                </span>
              </div>
            </div>

            {/* Color Selector */}
            {uniqueColors.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-bold uppercase tracking-wider text-gray-500">Color</span>
                  <span className="font-semibold text-gray-900">{selectedColor}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {uniqueColors.map((clr) => {
                    const hex = getColorSwatchHex(clr);
                    const active = selectedColor === clr;
                    return (
                      <button
                        key={clr}
                        type="button"
                        onClick={() => handleColorSelect(clr)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? 'border-gray-900 bg-gray-900 text-white shadow-sm'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                        }`}
                      >
                        {hex && (
                          <span
                            className="w-3 h-3 rounded-full border border-gray-300 shrink-0"
                            style={{ backgroundColor: hex }}
                          />
                        )}
                        <span>{clr}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {uniqueSizes.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-bold uppercase tracking-wider text-gray-500">Size</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('size-guide')}
                    className="inline-flex items-center gap-1 text-primary-600 hover:underline font-semibold"
                  >
                    <Ruler size={12} /> MOQ &amp; Size Guide
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {uniqueSizes.map((sz) => {
                    const variantForSz =
                      variants.find((v) => v.size === sz && v.color === selectedColor) ||
                      variants.find((v) => v.size === sz);
                    const stockOk = Number(variantForSz?.stock || 0) >= moq;
                    const active = selectedSize === sz;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => handleSizeSelect(sz)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                          active
                            ? 'border-primary-600 bg-primary-600 text-white shadow-sm'
                            : stockOk
                            ? 'border-gray-200 bg-white text-gray-800 hover:border-primary-500'
                            : 'border-dashed border-gray-300 bg-gray-50 text-gray-400'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Bulk Quantity Selector + Stock Availability */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-gray-500">
                  Bulk Quantity
                </span>
                <span
                  className={`font-bold ${
                    isOutOfStock ? 'text-red-600' : 'text-emerald-600'
                  }`}
                >
                  {isOutOfStock
                    ? `Stock (${currentStock}) < MOQ (${moq})`
                    : `${currentStock} units ready in stock`}
                </span>
              </div>

              <BulkQuantitySelector
                value={bulkQty}
                moq={moq}
                maxStock={currentStock}
                onChange={(val) => {
                  setCartError('');
                  setBulkQty(val);
                }}
              />
            </div>

            {cartError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{cartError}</span>
              </div>
            )}

            {/* Primary CTA Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition shadow-sm ${
                  addedNotice
                    ? 'bg-emerald-600 text-white'
                    : isOutOfStock
                    ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                    : 'bg-primary-600 hover:bg-primary-700 text-white'
                }`}
              >
                {addedNotice ? (
                  <>
                    <Check size={17} /> Added {bulkQty} Units
                  </>
                ) : (
                  <>
                    <ShoppingCart size={17} /> Add Lot to Cart
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleBuyNow}
                className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition shadow-sm ${
                  isOutOfStock
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : 'bg-gray-900 hover:bg-gray-800 text-white'
                }`}
              >
                <Zap size={16} /> Buy Bulk Now
              </button>
            </div>

            {/* Direct B2B Inquiry Actions */}
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={`https://wa.me/${WHATSAPP_NUM}?text=${whatsappText}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition"
              >
                <MessageCircle size={15} /> Order on WhatsApp
              </a>
              <a
                href={`tel:${PHONE_NUM}`}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-800 text-xs font-bold transition"
              >
                <Phone size={15} /> Call {DISPLAY_PHONE}
              </a>
            </div>

            {/* B2B Trust Badges */}
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-gray-100 text-center text-[11px] text-gray-600">
              <div className="p-2 rounded-xl bg-gray-50">
                <ShieldCheck size={16} className="mx-auto text-primary-600 mb-1" />
                <span className="font-semibold block">Factory Rate</span>
              </div>
              <div className="p-2 rounded-xl bg-gray-50">
                <Truck size={16} className="mx-auto text-primary-600 mb-1" />
                <span className="font-semibold block">B2B Dispatch</span>
              </div>
              <div className="p-2 rounded-xl bg-gray-50">
                <Package size={16} className="mx-auto text-primary-600 mb-1" />
                <span className="font-semibold block">MOQ Verified</span>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (2 cols): More Wholesale Lots */}
          <aside className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
              <h3 className="text-xs font-black uppercase tracking-wider text-gray-900">
                More Lots
              </h3>
              <Link
                to="/wholesale/shop"
                className="text-[11px] font-bold text-primary-600 hover:underline"
              >
                View All
              </Link>
            </div>
            {relatedProducts.length === 0 ? (
              <p className="text-xs text-gray-400">No additional wholesale lots in this category.</p>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
                {relatedProducts.slice(0, 4).map((rel) => {
                  const relImg = getProductDisplayImageUrl(rel.images);
                  return (
                    <Link
                      key={rel.id}
                      to={`/shop/wholesale/${rel.slug}`}
                      className="group flex lg:flex-col gap-2.5 p-2 rounded-xl border border-gray-100 hover:border-primary-300 transition"
                    >
                      <div className="w-16 h-16 lg:w-full lg:aspect-square rounded-lg overflow-hidden bg-gray-50 shrink-0">
                        <img
                          src={relImg}
                          onError={(e) => { e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER; }}
                          alt={rel.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-800 group-hover:text-primary-600 line-clamp-1">
                          {rel.name}
                        </p>
                        <p className="text-xs font-black text-primary-600 mt-0.5">
                          {formatPrice(rel.wholesalePrice)}
                        </p>
                        <p className="text-[10px] font-semibold text-gray-400">
                          MOQ: {rel.moq || 1} units
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </aside>
        </div>

        {/* ── 3-Tab Details Section ── */}
        <section className="mt-10 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex border-b border-gray-200 overflow-x-auto">
            {[
              ['description', 'Lot Description'],
              ['size-guide', 'MOQ & Size Guide'],
              ['reviews', 'Buyer Reviews'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-6 py-4 text-xs sm:text-sm font-bold whitespace-nowrap border-b-2 transition ${
                  activeTab === key
                    ? 'border-primary-600 text-primary-600 bg-primary-50/40'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-6">
            {activeTab === 'description' && (
              <div className="prose prose-sm max-w-none text-gray-700 space-y-3">
                <p className="leading-relaxed">
                  {product.description ||
                    'Factory-direct ClothMart wholesale apparel lot crafted for retail boutiques and regional distributors.'}
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-600 pt-2">
                  <li>• Minimum Order Quantity: <strong>{moq} units</strong></li>
                  <li>• Wholesale Unit Price: <strong>{formatPrice(product.wholesalePrice)}</strong></li>
                  <li>• Available Sizes: <strong>{uniqueSizes.join(', ') || 'Standard'}</strong></li>
                  <li>• Available Colors: <strong>{uniqueColors.join(', ') || 'Assorted'}</strong></li>
                </ul>
              </div>
            )}

            {activeTab === 'size-guide' && (
              <div className="space-y-4 text-xs text-gray-700">
                <p className="font-semibold text-gray-900">
                  Wholesale Lot Sizing &amp; MOQ Policy
                </p>
                <p>
                  Each wholesale order must meet or exceed the Minimum Order Quantity (<strong>{moq} units</strong>) per selected variant.
                  Need mixed sizes in a single bulk order? Add each size variant separately or contact our B2B desk via WhatsApp.
                </p>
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
              </div>
            )}

            {activeTab === 'reviews' && <ProductReviewsSection productId={product.id} />}
          </div>
        </section>

        {/* Related Products Grid (directly below Customer Reviews) */}
        {(loadingRelated || relatedProducts.length > 0) && (
          <section className="mt-10" aria-labelledby="wholesale-related-products-heading">
            <div className="flex items-end justify-between mb-5">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600 block">
                  Similar B2B Inventory
                </span>
                <h2
                  id="wholesale-related-products-heading"
                  className="text-lg sm:text-xl font-black text-gray-900"
                >
                  Related Products
                </h2>
              </div>
              <Link
                to="/wholesale/shop"
                className="text-xs font-bold text-primary-600 hover:underline whitespace-nowrap"
              >
                Explore All Lots →
              </Link>
            </div>
            {loadingRelated && relatedProducts.length === 0 ? (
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
                {relatedProducts.map((rel) => (
                  <WholesaleProductCard key={rel.id} product={rel} />
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Fullscreen Image Zoom Lightbox */}
      <ProductImageLightbox
        isOpen={zoomOpen}
        onClose={() => setZoomOpen(false)}
        images={gallery}
        activeIndex={activeImgIdx}
        onSelectIndex={setActiveImgIdx}
        title={product.name}
      />
    </div>
  );
}
