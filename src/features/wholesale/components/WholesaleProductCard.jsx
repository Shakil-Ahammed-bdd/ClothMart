// frontend/src/features/wholesale/components/WholesaleProductCard.jsx
// Dedicated product card for verified B2B wholesale buyers.
// Displays:
//   • Wholesale tier price & retail comparison
//   • Minimum Order Quantity (MOQ) badge
//   • Variant selection (size/color)
//   • Variant stock count
//   • Bulk Add to Cart with MOQ validation

import { useState } from 'react';
import { Check, AlertCircle, ShoppingCart, Eye, Tag } from 'lucide-react';
import ProductCardBase from '../../products/components/ProductCardBase.jsx';
import BulkQuantitySelector from './BulkQuantitySelector.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { useCart } from '../../../context/CartContext.jsx';
import Button from '../../../components/common/Button.jsx';

export default function WholesaleProductCard({ product, onQuickView }) {
  const { addWholesaleItem } = useCart();

  const primaryImg =
    product.images?.find((img) => img.isPrimary)?.url ||
    product.images?.[0]?.url ||
    'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&auto=format&fit=crop&q=80';

  const variants = product.variants || [];
  const moq = parseInt(product.moq, 10) || 1;

  const [selectedSize, setSelectedSize] = useState(variants[0]?.size || '');
  const [selectedColor, setSelectedColor] = useState(variants[0]?.color || '');
  const [bulkQty, setBulkQty] = useState(moq);
  const [addedNotice, setAddedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const activeVariant =
    variants.find((v) => v.size === selectedSize && v.color === selectedColor) ||
    variants[0];

  const currentStock = activeVariant?.stock || 0;
  const isOutOfStock = currentStock < moq;

  const availableSizes = [...new Set(variants.map((v) => v.size))];
  const availableColors = [...new Set(variants.map((v) => v.color))];

  // Calculate margin / discount percentage
  const discountPercent =
    product.retailPrice && product.wholesalePrice
      ? Math.round(((product.retailPrice - product.wholesalePrice) / product.retailPrice) * 100)
      : null;

  const handleAddToCart = (e) => {
    e.stopPropagation();
    setErrorMsg('');

    if (isOutOfStock || !activeVariant) {
      setErrorMsg('This variant is out of stock for the required MOQ.');
      return;
    }

    if (bulkQty < moq) {
      setErrorMsg(`Minimum Order Quantity (MOQ) is ${moq} units.`);
      return;
    }

    try {
      addWholesaleItem({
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
        imageUrl: primaryImg,
      });

      setAddedNotice(true);
      setTimeout(() => setAddedNotice(false), 2000);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  return (
    <ProductCardBase className="group border-gray-200">
      {/* ── Top: Product Image, MOQ Badge & Quick View ── */}
      <div
        className="relative overflow-hidden bg-gray-100 aspect-[3/4] cursor-pointer"
        onClick={() => onQuickView(product)}
      >
        <img
          src={primaryImg}
          alt={product.name}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />

        {/* MOQ Badge */}
        <div className="absolute top-3 left-3 bg-primary-700 text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-md flex items-center gap-1">
          <Tag size={12} /> MOQ: {moq} units
        </div>

        {/* Stock Badge */}
        <span
          className={`absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm ${
            isOutOfStock ? 'bg-red-500 text-white' : 'bg-blue-600 text-white'
          }`}
        >
          {isOutOfStock ? 'Stock < MOQ' : `${currentStock} units in stock`}
        </span>

        {/* Quick View Hover */}
        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickView(product);
            }}
            className="bg-white text-gray-800 text-xs font-bold px-3.5 py-2 rounded-xl shadow-lg flex items-center gap-1.5 hover:bg-primary-600 hover:text-white transition"
          >
            <Eye size={14} /> Quick View Lot
          </button>
        </div>
      </div>

      {/* ── Middle: Info, Pricing & Variant Selectors ── */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Category */}
          <span className="text-[10px] uppercase font-bold text-primary-700 tracking-wider block mb-1">
            {product.category?.name || 'Wholesale Lot'}
          </span>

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

          {/* Pricing Comparison (Wholesale vs Retail) */}
          <div className="bg-primary-50/60 border border-primary-100 rounded-xl p-2.5 mb-3 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-gray-500 uppercase block">
                Wholesale Price
              </span>
              <span className="text-base font-black text-primary-700">
                {formatPrice(product.wholesalePrice)}
                <span className="text-[11px] font-normal text-gray-500"> / unit</span>
              </span>
            </div>

            {product.retailPrice && (
              <div className="text-right">
                <span className="text-[10px] font-medium text-gray-400 block line-through">
                  Retail: {formatPrice(product.retailPrice)}
                </span>
                {discountPercent && (
                  <span className="badge badge-green text-[10px] font-bold">
                    Save {discountPercent}%
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Size Selectors */}
          {availableSizes.length > 0 && (
            <div className="mb-2">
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

          {/* Bulk Quantity Selector */}
          <div className="mb-3">
            <span className="text-[10px] uppercase font-bold text-gray-500 block mb-1">
              Order Quantity (Min {moq} units)
            </span>
            <BulkQuantitySelector
              quantity={bulkQty}
              moq={moq}
              maxStock={currentStock}
              onChange={(q) => setBulkQty(q)}
              disabled={isOutOfStock}
            />
          </div>

          {errorMsg && (
            <p className="text-[11px] text-red-600 font-semibold mb-2 flex items-center gap-1">
              <AlertCircle size={12} /> {errorMsg}
            </p>
          )}
        </div>

        {/* ── Bottom: Total & Bulk Add to Cart ── */}
        <div className="pt-3 border-t border-gray-100 flex items-center justify-between mt-2">
          <div>
            <span className="text-[10px] text-gray-400 block">Lot Total</span>
            <span className="text-sm font-black text-gray-900">
              {formatPrice(product.wholesalePrice * bulkQty)}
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
                <AlertCircle size={14} /> Stock &lt; MOQ
              </>
            ) : (
              <>
                <ShoppingCart size={14} /> Bulk Add ({bulkQty})
              </>
            )}
          </Button>
        </div>
      </div>
    </ProductCardBase>
  );
}
