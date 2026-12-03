// frontend/src/features/retail/components/RetailProductCard.jsx
// Dedicated product card for retail customers.
// Shows retail price, variant selectors (size/color), stock indicator, Quick View, and Add to Cart.

import { useState } from 'react';
import { ShoppingCart, Eye, Check, AlertCircle } from 'lucide-react';
import ProductCardBase from '../../products/components/ProductCardBase.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { useCart } from '../../../context/CartContext.jsx';
import Button from '../../../components/common/Button.jsx';

export default function RetailProductCard({ product, onQuickView }) {
  const { addItem } = useCart();

  // Find primary image or fallback
  const primaryImg =
    product.images?.find((img) => img.isPrimary)?.url ||
    product.images?.[0]?.url ||
    'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&auto=format&fit=crop&q=80';

  // Variant selection state
  const variants = product.variants || [];
  const [selectedSize, setSelectedSize] = useState(variants[0]?.size || '');
  const [selectedColor, setSelectedColor] = useState(variants[0]?.color || '');
  const [addedNotice, setAddedNotice] = useState(false);

  // Find active variant matching selected size & color
  const activeVariant = variants.find(
    (v) => v.size === selectedSize && v.color === selectedColor
  ) || variants[0];

  const currentStock = activeVariant?.stock || 0;
  const isOutOfStock = currentStock <= 0;

  // Distinct sizes and colors for this product
  const availableSizes = [...new Set(variants.map((v) => v.size))];
  const availableColors = [...new Set(variants.map((v) => v.color))];

  const handleAddToCart = (e) => {
    e.stopPropagation();
    if (isOutOfStock || !activeVariant) return;

    addItem({
      productId: product.id,
      variantId: activeVariant.id,
      name: product.name,
      slug: product.slug,
      size: activeVariant.size,
      color: activeVariant.color,
      price: product.retailPrice,
      quantity: 1,
      stock: activeVariant.stock,
      imageUrl: primaryImg,
    });

    setAddedNotice(true);
    setTimeout(() => setAddedNotice(false), 1800);
  };

  return (
    <ProductCardBase className="group">
      {/* ── Top: Product Image & Badges ── */}
      <div className="relative overflow-hidden bg-gray-100 aspect-[3/4] cursor-pointer" onClick={() => onQuickView(product)}>
        <img
          src={primaryImg}
          alt={product.name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* Category Badge */}
        <span className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm text-gray-800 text-[11px] font-bold px-2.5 py-1 rounded-md shadow-sm">
          {product.category?.name || 'Apparel'}
        </span>

        {/* Stock Badge */}
        <span
          className={`absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm ${
            isOutOfStock
              ? 'bg-red-500 text-white'
              : 'bg-green-600 text-white'
          }`}
        >
          {isOutOfStock ? 'Out of Stock' : 'In Stock'}
        </span>

        {/* Quick View Overlay Button */}
        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            className="bg-white text-gray-800 text-xs font-bold px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-1.5 hover:bg-primary-600 hover:text-white transition"
          >
            <Eye size={14} /> Quick View
          </button>
        </div>
      </div>

      {/* ── Middle: Product Details & Variant Selectors ── */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h3
            onClick={() => onQuickView(product)}
            className="font-bold text-gray-900 text-sm hover:text-primary-600 cursor-pointer line-clamp-1 mb-1 transition"
            title={product.name}
          >
            {product.name}
          </h3>

          <p className="text-xs text-gray-500 line-clamp-2 mb-3">
            {product.description}
          </p>

          {/* Size Selectors */}
          {availableSizes.length > 0 && (
            <div className="mb-2.5">
              <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1">
                Size
              </span>
              <div className="flex flex-wrap gap-1">
                {availableSizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedSize(sz);
                    }}
                    className={`text-[11px] px-2 py-0.5 rounded border font-semibold transition ${
                      selectedSize === sz
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Color Selectors */}
          {availableColors.length > 1 && (
            <div className="mb-3">
              <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1">
                Color: <span className="text-gray-700 font-semibold">{selectedColor}</span>
              </span>
              <div className="flex flex-wrap gap-1">
                {availableColors.map((clr) => (
                  <button
                    key={clr}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedColor(clr);
                    }}
                    className={`text-[10px] px-2 py-0.5 rounded-full border transition ${
                      selectedColor === clr
                        ? 'bg-gray-900 text-white border-gray-900 font-bold'
                        : 'bg-gray-100 text-gray-600 border-transparent hover:bg-gray-200'
                    }`}
                  >
                    {clr}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Bottom: Price & Add to Cart ── */}
        <div className="pt-3 border-t border-gray-100 flex items-center justify-between mt-2">
          <div>
            <span className="text-xs text-gray-400 block">Retail Price</span>
            <span className="text-base font-extrabold text-gray-900">
              {formatPrice(product.retailPrice)}
            </span>
          </div>

          <Button
            size="sm"
            variant={addedNotice ? 'success' : isOutOfStock ? 'outline' : 'primary'}
            disabled={isOutOfStock}
            onClick={handleAddToCart}
            className="text-xs px-3 py-1.5"
          >
            {addedNotice ? (
              <>
                <Check size={14} /> Added
              </>
            ) : isOutOfStock ? (
              <>
                <AlertCircle size={14} /> Sold Out
              </>
            ) : (
              <>
                <ShoppingCart size={14} /> Add to Cart
              </>
            )}
          </Button>
        </div>
      </div>
    </ProductCardBase>
  );
}
