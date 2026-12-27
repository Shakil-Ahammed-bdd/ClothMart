// frontend/src/features/wholesale/components/WholesaleProductCard.jsx
// YUSHA-inspired minimalist wholesale product card matching RetailProductCard's design language
// while preserving wholesale unit pricing, wholesale discounts, MOQ badge, and bulk quick-add.

import { useState, useRef, memo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Heart, Check } from 'lucide-react';
import { formatPrice } from '../../../utils/formatters.js';
import {
  PRODUCT_IMAGE_PLACEHOLDER,
  getProductDisplayImageUrl,
  getProductImageUrl,
} from '../../../utils/productImage.js';
import { useCart } from '../../../context/CartContext.jsx';
import { useWishlist } from '../../../context/WishlistContext.jsx';

function WholesaleProductCard({ product }) {
  const navigate = useNavigate();
  const { wholesaleItems, addWholesaleItem, removeWholesaleItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const wishlisted = isWishlisted(product.id);

  const productImageUrl = getProductImageUrl(product.images);
  const primaryImg = getProductDisplayImageUrl(product.images);

  const isPreOrder = Boolean(product.isPreOrder);
  const preOrderOpen = isPreOrder && Boolean(product.preOrderOpen);
  const moq = parseInt(product.moq, 10) || 1;
  const variants = product.variants || [];
  const eligibleVariant = isPreOrder
    ? variants[0]
    : variants.find((v) => Number(v.stock) >= moq) ||
      variants.find((v) => Number(v.stock) > 0) ||
      variants[0];
  const currentStock = eligibleVariant ? Number(eligibleVariant.stock) : 0;
  const isOutOfStock = isPreOrder
    ? !preOrderOpen || !eligibleVariant || (product.preOrderRemaining !== null && product.preOrderRemaining < moq)
    : !eligibleVariant || currentStock < moq;

  const inCartItem =
    wholesaleItems.find((i) => eligibleVariant && Number(i.variantId) === Number(eligibleVariant.id)) ||
    wholesaleItems.find((i) => Number(i.productId) === Number(product.id)) ||
    null;
  const isInCart = Boolean(inCartItem);

  const togglingRef = useRef(false);
  const [cartError, setCartError] = useState('');

  const hasDiscount =
    Number(product.wholesaleDiscountPct) > 0 &&
    Number(product.basePrice) > Number(product.wholesalePrice);

  const handleToggleCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (togglingRef.current) return;
    setCartError('');

    // Toggle OFF: remove immediately if already in cart
    if (isInCart && inCartItem) {
      togglingRef.current = true;
      try {
        await removeWholesaleItem(inCartItem.variantId);
      } finally {
        togglingRef.current = false;
      }
      return;
    }

    if (isOutOfStock || !eligibleVariant) {
      navigate(`/shop/wholesale/${product.slug}`);
      return;
    }

    // Toggle ON: optimistic add updates state instantaneously
    togglingRef.current = true;
    try {
      await addWholesaleItem({
        productId: product.id,
        variantId: eligibleVariant.id,
        name: product.name,
        slug: product.slug,
        size: eligibleVariant.size,
        color: eligibleVariant.color,
        price: product.wholesalePrice,
        wholesalePrice: product.wholesalePrice,
        retailPrice: product.retailPrice,
        moq,
        quantity: moq,
        stock: isPreOrder ? (product.preOrderRemaining ?? 9999) : eligibleVariant.stock,
        isPreOrder,
        preOrderExpectedArrival: product.preOrderExpectedArrival || null,
        preOrderEstimatedDelivery: product.preOrderEstimatedDelivery || null,
        imageUrl: productImageUrl,
      });
    } catch (err) {
      setCartError(err.response?.data?.message || err.message || 'Could not add wholesale lot.');
      setTimeout(() => setCartError(''), 2800);
    } finally {
      togglingRef.current = false;
    }
  };

  return (
    <div className="group flex flex-col">
      {/* Product Image Area */}
      <Link
        to={`/shop/wholesale/${product.slug}`}
        className="relative block aspect-[3/4] w-full overflow-hidden rounded-lg bg-gray-50 border border-gray-100"
      >
        <img
          src={primaryImg}
          onError={(e) => { e.currentTarget.src = PRODUCT_IMAGE_PLACEHOLDER; }}
          alt={product.name}
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
          decoding="async"
        />

        {/* Top-left MOQ & Pre-Order Pills */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1">
          {isPreOrder && (
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white shadow-sm ${
                preOrderOpen ? 'bg-amber-500' : 'bg-gray-700'
              }`}
            >
              {preOrderOpen ? 'PRE-ORDER' : 'CLOSED'}
            </span>
          )}
          <span className="rounded bg-gray-900/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm w-fit">
            MOQ: {moq}
          </span>
        </div>

        {/* Top-right Wishlist Heart */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id, product);
          }}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-2.5 right-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm transition hover:scale-105 ${
            wishlisted ? 'text-primary-600' : 'text-primary-500 hover:text-primary-700'
          }`}
        >
          <Heart size={16} className={wishlisted ? 'fill-primary-600' : ''} />
        </button>

        {/* Bottom-left Toggle Add/Remove MOQ Lot Button */}
        <button
          type="button"
          onClick={handleToggleCart}
          title={
            isInCart
              ? 'Remove lot from cart'
              : isOutOfStock
              ? 'View lot details'
              : `Add ${moq} units (MOQ) to cart`
          }
          aria-label={
            isInCart
              ? `Remove ${product.name} from cart`
              : isOutOfStock
              ? `View ${product.name} lot details`
              : `Add ${moq} units of ${product.name} to cart`
          }
          aria-pressed={isInCart}
          className={`absolute bottom-2.5 left-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full shadow-sm transition-all duration-150 hover:scale-105 active:scale-95 ${
            isInCart
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-white/95 text-primary-600 hover:bg-primary-600 hover:text-white'
          }`}
        >
          {isInCart ? <Check size={15} /> : <ShoppingBag size={15} />}
        </button>

        {/* Bottom-right Status / Discount Pill */}
        {isOutOfStock ? (
          <span className="absolute bottom-2.5 right-2.5 rounded bg-red-600/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            {isPreOrder ? 'Closed' : 'Stock < MOQ'}
          </span>
        ) : hasDiscount ? (
          <span className="absolute bottom-2.5 right-2.5 rounded bg-primary-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
            -{Math.round(Number(product.wholesaleDiscountPct))}%
          </span>
        ) : null}
      </Link>

      {/* Product Title, Wholesale Price & MOQ */}
      <Link to={`/shop/wholesale/${product.slug}`} className="mt-2.5 block px-0.5">
        <h3
          className="truncate text-xs sm:text-[13px] font-medium uppercase tracking-tight text-gray-800 group-hover:text-primary-600 transition-colors"
          title={product.name}
        >
          {product.name}
        </h3>
        <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
          <span className="text-sm font-bold text-primary-600">
            {formatPrice(product.wholesalePrice)}
          </span>
          <span className="text-[11px] font-medium text-gray-500">/ unit</span>
          {hasDiscount && (
            <span className="text-xs text-gray-400 line-through">
              {formatPrice(product.basePrice)}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[11px] text-gray-500 truncate">
          {isPreOrder
            ? product.preOrderExpectedArrival
              ? `Est. Arrival: ${new Date(product.preOrderExpectedArrival).toLocaleDateString()} • Min ${moq}`
              : `Pre-Order • Min ${moq} units`
            : isOutOfStock
            ? `Min ${moq} units • Check variants`
            : `${currentStock} units ready • Min ${moq}`}
        </p>
      </Link>

      {cartError && (
        <p className="mt-1 px-0.5 text-[11px] font-medium text-red-600 truncate">{cartError}</p>
      )}
    </div>
  );
}

export default memo(WholesaleProductCard);
