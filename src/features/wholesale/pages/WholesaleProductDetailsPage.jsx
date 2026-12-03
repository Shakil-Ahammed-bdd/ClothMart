// frontend/src/features/wholesale/pages/WholesaleProductDetailsPage.jsx
// Dedicated wholesale product details page for verified B2B buyers.
// Route: /shop/wholesale/:slug

import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Tag,
  ShieldCheck,
  Truck,
  Building2,
  Check,
  AlertCircle,
  ShoppingCart,
  ChevronRight,
  Package,
} from 'lucide-react';
import * as wholesaleService from '../services/wholesaleService.js';
import BulkQuantitySelector from '../components/BulkQuantitySelector.jsx';
import WholesaleProductCard from '../components/WholesaleProductCard.jsx';
import Loader from '../../../components/common/Loader.jsx';
import Button from '../../../components/common/Button.jsx';
import Alert from '../../../components/common/Alert.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { useCart } from '../../../context/CartContext.jsx';

export default function WholesaleProductDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addWholesaleItem } = useCart();

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [activeImage, setActiveImage] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [bulkQty, setBulkQty] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);
  const [cartError, setCartError] = useState('');

  useEffect(() => {
    async function loadProduct() {
      try {
        setLoading(true);
        setError('');
        const res = await wholesaleService.getWholesaleProductBySlug(slug);
        const data = res.data;
        setProduct(data);

        // Set initial image and variant defaults
        setActiveImage(
          data.images?.find((img) => img.isPrimary)?.url ||
          data.images?.[0]?.url ||
          ''
        );
        const variants = data.variants || [];
        setSelectedSize(variants[0]?.size || '');
        setSelectedColor(variants[0]?.color || '');
        setBulkQty(data.moq || 1);

        // Load related wholesale products
        try {
          const relatedRes = await wholesaleService.getWholesaleProducts({
            categoryId: data.categoryId,
            limit: 4,
          });
          setRelatedProducts(
            (relatedRes.data?.products || []).filter((p) => p.slug !== slug)
          );
        } catch {
          // ignore related product error
        }
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load wholesale product details.');
      } finally {
        setLoading(false);
      }
    }

    if (slug) loadProduct();
  }, [slug]);

  if (loading) {
    return <Loader message="Loading wholesale product specifications..." />;
  }

  if (error || !product) {
    return (
      <div className="container-page py-16 text-center">
        <div className="card p-8 max-w-md mx-auto">
          <AlertCircle size={40} className="mx-auto text-red-500 mb-3" />
          <h2 className="text-xl font-bold mb-2">Product Not Found</h2>
          <p className="text-sm text-gray-500 mb-6">{error || 'This wholesale lot is unavailable.'}</p>
          <Link to="/shop/wholesale">
            <Button variant="primary">Return to Wholesale Portal</Button>
          </Link>
        </div>
      </div>
    );
  }

  const moq = parseInt(product.moq, 10) || 1;
  const activeVariant =
    product.variants?.find((v) => v.size === selectedSize && v.color === selectedColor) ||
    product.variants?.[0];

  const currentStock = activeVariant?.stock || 0;
  const isOutOfStock = currentStock < moq;

  const handleAddToCart = () => {
    setCartError('');
    if (isOutOfStock || !activeVariant) {
      setCartError('Selected size and color combination is out of stock.');
      return;
    }

    if (bulkQty < moq) {
      setCartError(`Quantity cannot be less than Minimum Order Quantity (${moq} units).`);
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
        imageUrl: activeImage || product.images?.[0]?.url,
      });

      setAddedNotice(true);
      setTimeout(() => setAddedNotice(false), 2000);
    } catch (err) {
      setCartError(err.message);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="container-page">
        {/* Breadcrumb Navigation */}
        <nav className="flex items-center gap-2 text-xs text-gray-500 mb-6">
          <Link to="/" className="hover:text-primary-600">Home</Link>
          <ChevronRight size={12} />
          <Link to="/shop/wholesale" className="hover:text-primary-600">Wholesale Portal</Link>
          <ChevronRight size={12} />
          <span className="text-gray-900 font-semibold truncate max-w-xs">{product.name}</span>
        </nav>

        {/* Main Product Details Card */}
        <div className="card p-6 sm:p-10 mb-12">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            {/* Left: Product Images Gallery */}
            <div>
              <div className="aspect-[3/4] bg-gray-100 rounded-2xl overflow-hidden mb-4 border border-gray-100 shadow-sm">
                <img
                  src={activeImage}
                  alt={product.name}
                  className="w-full h-full object-cover object-center"
                />
              </div>

              {/* Thumbnails */}
              {product.images?.length > 1 && (
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {product.images.map((img) => (
                    <button
                      key={img.id}
                      onClick={() => setActiveImage(img.url)}
                      className={`w-20 h-24 rounded-xl overflow-hidden border-2 transition flex-shrink-0 ${
                        activeImage === img.url
                          ? 'border-primary-600 shadow-md'
                          : 'border-gray-200 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <img src={img.url} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right: B2B Specifications, Pricing & Bulk Order Controls */}
            <div className="flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="badge badge-purple">{product.category?.name || 'Wholesale Lot'}</span>
                  <span className="badge badge-yellow flex items-center gap-1 font-bold">
                    <Tag size={12} /> MOQ: {moq} Units
                  </span>
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-3 tracking-tight">
                  {product.name}
                </h1>

                <p className="text-sm text-gray-600 mb-6 leading-relaxed">
                  {product.description}
                </p>

                {/* Wholesale Tier Pricing Banner */}
                <div className="bg-primary-50/70 border border-primary-200 rounded-2xl p-5 mb-6">
                  <div className="flex items-baseline justify-between mb-2">
                    <div>
                      <span className="text-xs uppercase font-bold text-gray-500 block">
                        Wholesale Price (Per Unit)
                      </span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-primary-700">
                          {formatPrice(product.wholesalePrice)}
                        </span>
                        <span className="text-xs text-gray-500 font-medium">/ piece</span>
                      </div>
                    </div>

                    {product.retailPrice && (
                      <div className="text-right">
                        <span className="text-xs text-gray-400 block line-through">
                          Retail: {formatPrice(product.retailPrice)}
                        </span>
                        <span className="badge badge-green text-xs font-bold">
                          B2B Trade Discount: Save{' '}
                          {Math.round(((product.retailPrice - product.wholesalePrice) / product.retailPrice) * 100)}%
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-primary-800 font-medium pt-2 border-t border-primary-200/60 flex items-center gap-1.5">
                    <Building2 size={13} /> Minimum order quantity is {moq} units per wholesale lot.
                  </p>
                </div>

                {/* Size Selection */}
                {product.availableSizes?.length > 0 && (
                  <div className="mb-5">
                    <label className="label text-xs uppercase font-bold text-gray-600">
                      Available Sizes
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {product.availableSizes.map((sz) => (
                        <button
                          key={sz}
                          onClick={() => setSelectedSize(sz)}
                          className={`text-xs px-3.5 py-2 rounded-xl border font-bold transition ${
                            selectedSize === sz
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
                {product.availableColors?.length > 0 && (
                  <div className="mb-5">
                    <label className="label text-xs uppercase font-bold text-gray-600">
                      Color: <span className="text-gray-900 font-semibold">{selectedColor}</span>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {product.availableColors.map((clr) => (
                        <button
                          key={clr}
                          onClick={() => setSelectedColor(clr)}
                          className={`text-xs px-3 py-1.5 rounded-full border transition ${
                            selectedColor === clr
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

                {/* Real-time Variant Stock Indicator */}
                <div className="mb-6">
                  {isOutOfStock ? (
                    <span className="text-xs text-red-600 font-bold flex items-center gap-1.5">
                      <AlertCircle size={14} /> Available stock ({currentStock} units) is below the required MOQ ({moq} units).
                    </span>
                  ) : (
                    <span className="text-xs text-blue-700 font-semibold flex items-center gap-1.5">
                      <Package size={14} /> Available wholesale inventory:{' '}
                      <span className="font-bold">{currentStock} units ready for dispatch</span>
                    </span>
                  )}
                </div>

                {/* Bulk Quantity Selector */}
                {!isOutOfStock && (
                  <div className="mb-6">
                    <label className="label text-xs uppercase font-bold text-gray-600">
                      Order Quantity (Min {moq} units)
                    </label>
                    <BulkQuantitySelector
                      quantity={bulkQty}
                      moq={moq}
                      maxStock={currentStock}
                      onChange={(q) => setBulkQty(q)}
                    />
                  </div>
                )}

                {cartError && (
                  <Alert type="error" message={cartError} className="mb-4 text-xs" />
                )}
              </div>

              {/* Total & Add to Wholesale Cart */}
              <div className="space-y-4 pt-6 border-t border-gray-100">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-500">Lot Total ({bulkQty} pieces):</span>
                  <span className="text-2xl font-black text-gray-900">
                    {formatPrice(product.wholesalePrice * bulkQty)}
                  </span>
                </div>

                <Button
                  variant={addedNotice ? 'success' : isOutOfStock ? 'outline' : 'primary'}
                  disabled={isOutOfStock}
                  onClick={handleAddToCart}
                  fullWidth
                  className="py-3.5 text-sm font-bold shadow-md"
                >
                  {addedNotice ? (
                    <>
                      <Check size={18} /> Added to Wholesale Cart!
                    </>
                  ) : isOutOfStock ? (
                    'Insufficient Stock for MOQ'
                  ) : (
                    <>
                      <ShoppingCart size={18} /> Add {bulkQty} Units to Wholesale Cart
                    </>
                  )}
                </Button>

                {/* Assurance Details */}
                <div className="grid grid-cols-2 gap-4 text-xs text-gray-500 pt-2 border-t border-gray-100">
                  <span className="flex items-center gap-1.5">
                    <Truck size={14} className="text-primary-600" /> B2B Delivery across Bangladesh
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-primary-600" /> Guaranteed factory quality
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Related Wholesale Lots */}
        {relatedProducts.length > 0 && (
          <div>
            <h3 className="text-xl font-bold text-gray-900 mb-6">
              Related Wholesale Apparel Lots
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {relatedProducts.map((relProduct) => (
                <WholesaleProductCard
                  key={relProduct.id}
                  product={relProduct}
                  onQuickView={(p) => navigate(`/shop/wholesale/${p.slug}`)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
