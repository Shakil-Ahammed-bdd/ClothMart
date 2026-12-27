// frontend/src/features/cart/pages/CartPage.jsx
// Cart Page with separate Retail and Wholesale shopping carts.

import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Building2, Trash2, ArrowRight, ShieldCheck, AlertCircle, Clock, RotateCcw } from 'lucide-react';
import { useCart } from '../../../context/CartContext.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import Button from '../../../components/common/Button.jsx';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../../../utils/productImage.js';

export default function CartPage() {
  const {
    retailItems,
    wholesaleItems,
    removeRetailItem,
    updateRetailQty,
    clearRetailCart,
    retailTotalItems,
    retailTotalAmount,
    removeWholesaleItem,
    updateWholesaleQty,
    clearWholesaleCart,
    wholesaleTotalItems,
    wholesaleTotalAmount,
    reservationExpiresAt,
    reservationExpired,
    revalidateReservations,
  } = useCart();

  const { user, isAuthenticated, isWholesale, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [cartError, setCartError] = useState('');
  const [revalidating, setRevalidating] = useState(false);
  const [remainingText, setRemainingText] = useState('');

  useEffect(() => {
    if (!reservationExpiresAt) {
      setRemainingText('');
      return;
    }
    const updateTimer = () => {
      const diff = new Date(reservationExpiresAt).getTime() - Date.now();
      if (diff <= 0) {
        setRemainingText('Expired');
        return;
      }
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setRemainingText(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [reservationExpiresAt]);

  // Strictly lock cart channel to user's storefront role
  const [activeTab, setActiveTab] = useState(() =>
    isWholesale ? 'wholesale' : isAdmin && wholesaleItems.length > 0 && retailItems.length === 0 ? 'wholesale' : 'retail'
  );

  const effectiveTab = isWholesale ? 'wholesale' : !isAdmin ? 'retail' : activeTab;
  const isRetail = effectiveTab === 'retail';
  const currentItems = isRetail ? retailItems : wholesaleItems;
  const totalAmount = isRetail ? retailTotalAmount : wholesaleTotalAmount;
  const totalItemsCount = isRetail ? retailTotalItems : wholesaleTotalItems;

  const handleCheckout = () => {
    setCartError('');
    if (reservationExpired || remainingText === 'Expired') {
      setCartError('Your stock reservation has expired. Click "Revalidate Stock" before proceeding to checkout.');
      return;
    }
    if (!isRetail) {
      for (const item of currentItems) {
        const moq = parseInt(item.moq, 10) || 1;
        if (item.quantity < moq) {
          setCartError(`"${item.name}" requires a minimum order quantity (MOQ) of ${moq} units.`);
          return;
        }
        if (item.stock !== undefined && item.quantity > item.stock) {
          setCartError(`"${item.name}" exceeds available stock (${item.stock} units).`);
          return;
        }
      }
    }

    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: { pathname: '/checkout', search: `?type=${effectiveTab}` },
          checkoutNotice: true,
        },
      });
      return;
    }
    navigate(`/checkout?type=${effectiveTab}`);
  };

  return (
    <div className="bg-gray-50 min-h-screen py-8">
      <div className="container-page max-w-6xl">
        {/* Page Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-gray-200 mb-8 gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              Shopping Cart
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Review and manage your selected clothing items before checkout.
            </p>
          </div>

          {/* Cart Channel Badge / Tabs (Role-Restricted) */}
          {isAdmin ? (
            <div className="inline-flex p-1 bg-gray-200 rounded-xl">
              <button
                onClick={() => setActiveTab('retail')}
                className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition ${
                  effectiveTab === 'retail'
                    ? 'bg-white text-primary-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <ShoppingBag size={16} />
                Retail Cart
                {retailTotalItems > 0 && (
                  <span className="bg-primary-100 text-primary-700 text-xs px-2 py-0.5 rounded-full">
                    {retailTotalItems}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('wholesale')}
                className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition ${
                  effectiveTab === 'wholesale'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Building2 size={16} />
                Wholesale Cart
                {wholesaleTotalItems > 0 && (
                  <span className="bg-indigo-100 text-indigo-700 text-xs px-2 py-0.5 rounded-full">
                    {wholesaleTotalItems}
                  </span>
                )}
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-xs sm:text-sm font-bold text-gray-800 shadow-sm">
              {isWholesale ? (
                <>
                  <Building2 size={16} className="text-indigo-600" />
                  <span>Wholesale Bulk Cart ({wholesaleTotalItems})</span>
                </>
              ) : (
                <>
                  <ShoppingBag size={16} className="text-primary-600" />
                  <span>Retail Cart ({retailTotalItems})</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Cart Contents */}
        {currentItems.length === 0 ? (
          <div className="card p-12 text-center max-w-lg mx-auto">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 mx-auto mb-4">
              {isRetail ? <ShoppingBag size={32} /> : <Building2 size={32} />}
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              Your {isRetail ? 'Retail' : 'Wholesale'} Cart is Empty
            </h3>
            <p className="text-sm text-gray-500 mb-6">
              {isRetail
                ? 'Discover our high-quality everyday casual & formal fashion collection.'
                : 'Browse bulk wholesale catalogue and take advantage of commercial tier rates.'}
            </p>
            <Link to={isRetail ? '/shop/retail' : '/shop/wholesale'}>
              <Button variant="primary">
                Browse {isRetail ? 'Retail Store' : 'Wholesale Portal'}
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Items Table */}
            <div className="lg:col-span-2 space-y-4">
              <div className="card overflow-hidden">
                <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    {currentItems.length} {currentItems.length === 1 ? 'Product Line' : 'Product Lines'} ({totalItemsCount} Total Units)
                  </span>
                  <button
                    onClick={isRetail ? clearRetailCart : clearWholesaleCart}
                    className="text-xs text-red-600 hover:underline flex items-center gap-1 font-semibold"
                  >
                    <Trash2 size={13} /> Clear {isRetail ? 'Retail' : 'Wholesale'} Cart
                  </button>
                </div>

                <div className="divide-y divide-gray-100">
                  {currentItems.map((item) => {
                    const unitPrice = isRetail ? item.price : (item.wholesalePrice || item.price);
                    const lineTotal = unitPrice * item.quantity;
                    const moq = item.moq || 1;

                    return (
                      <div key={item.variantId} className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                        <div className="flex items-center gap-4">
                          <img
                            src={item.image || item.imageUrl || PRODUCT_IMAGE_PLACEHOLDER}
                            alt={item.name}
                            className="w-16 h-16 object-cover rounded-lg border border-gray-200 shrink-0"
                          />
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="text-sm font-bold text-gray-900">{item.name}</h4>
                              {item.isPreOrder && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-black uppercase tracking-wide">
                                  PRE-ORDER
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                              <span>Size: <strong className="text-gray-800">{item.size}</strong></span>
                              <span>•</span>
                              <span>Color: <strong className="text-gray-800">{item.color}</strong></span>
                            </div>
                            {item.isPreOrder && (item.preOrderExpectedArrival || item.preOrderEstimatedDelivery) && (
                              <p className="text-[11px] font-semibold text-amber-700 mt-1">
                                {item.preOrderExpectedArrival
                                  ? `Est. Arrival: ${new Date(item.preOrderExpectedArrival).toLocaleDateString()}`
                                  : item.preOrderEstimatedDelivery}
                              </p>
                            )}
                            {!isRetail && moq > 1 && (
                              <span className="inline-block mt-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                                MOQ: {moq} pcs
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Quantity controls & Price */}
                        <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto">
                          <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden bg-white">
                            <button
                              type="button"
                              disabled={!isRetail && item.quantity <= moq}
                              onClick={async () => {
                                setCartError('');
                                const newQty = item.quantity - 1;
                                try {
                                  if (isRetail) await updateRetailQty(item.variantId, newQty);
                                  else await updateWholesaleQty(item.variantId, newQty);
                                } catch (err) {
                                  setCartError(err.response?.data?.message || err.message || 'Failed to update quantity.');
                                }
                              }}
                              className="px-3 py-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed font-bold text-sm"
                            >
                              -
                            </button>
                            <span className="px-3 py-1.5 text-xs font-bold text-gray-900 min-w-8 text-center">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                setCartError('');
                                const newQty = item.quantity + 1;
                                try {
                                  if (isRetail) await updateRetailQty(item.variantId, newQty);
                                  else await updateWholesaleQty(item.variantId, newQty);
                                } catch (err) {
                                  setCartError(err.response?.data?.message || err.message || 'Insufficient available stock.');
                                }
                              }}
                              className="px-3 py-1.5 text-gray-600 hover:bg-gray-100 font-bold text-sm"
                            >
                              +
                            </button>
                          </div>

                          <div className="text-right min-w-24">
                            <div className="text-sm font-bold text-gray-900">
                              ৳{lineTotal.toLocaleString()}
                            </div>
                            <div className="text-[11px] text-gray-400">
                              ৳{unitPrice.toLocaleString()} / unit
                            </div>
                          </div>

                          <button
                            onClick={() => (isRetail ? removeRetailItem(item.variantId) : removeWholesaleItem(item.variantId))}
                            className="text-gray-400 hover:text-red-600 transition p-1"
                            title="Remove line"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Order Summary Sidebar */}
            <div className="space-y-4">
              <div className="card p-6">
                <h3 className="text-base font-bold text-gray-900 mb-4 pb-3 border-b border-gray-100 flex items-center justify-between">
                  <span>Order Summary</span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase ${
                    isRetail ? 'bg-primary-50 text-primary-700' : 'bg-indigo-50 text-indigo-700'
                  }`}>
                    {isRetail ? 'Retail Order' : 'Wholesale Bulk'}
                  </span>
                </h3>

                <div className="space-y-3 text-sm text-gray-600 mb-6">
                  <div className="flex justify-between">
                    <span>Subtotal ({totalItemsCount} units)</span>
                    <span className="font-semibold text-gray-900">৳{totalAmount.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Estimated Shipping</span>
                    <span className="text-green-600 font-semibold">
                      {isRetail ? (totalAmount > 1500 ? 'FREE' : '৳60') : 'Standard Courier (BDT)'}
                    </span>
                  </div>
                  <div className="pt-3 border-t border-gray-100 flex justify-between text-base font-black text-gray-900">
                    <span>Estimated Total</span>
                    <span className="text-primary-600">৳{totalAmount.toLocaleString()}</span>
                  </div>
                </div>

                {(reservationExpired || remainingText === 'Expired') ? (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 space-y-2">
                    <div className="flex items-start gap-2">
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <span>Your cart stock reservation has expired. Revalidate availability before checkout.</span>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={revalidating}
                      onClick={async () => {
                        setRevalidating(true);
                        setCartError('');
                        try {
                          await revalidateReservations(isRetail ? 'RETAIL' : 'WHOLESALE');
                        } catch (err) {
                          setCartError(err.response?.data?.message || err.message || 'Some items are no longer available.');
                        } finally {
                          setRevalidating(false);
                        }
                      }}
                      className="w-full gap-1.5 text-xs font-bold"
                    >
                      <RotateCcw size={13} /> {revalidating ? 'Revalidating...' : 'Revalidate Stock'}
                    </Button>
                  </div>
                ) : remainingText && (
                  <div className="mb-4 p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Clock size={14} /> Stock Reserved
                    </span>
                    <span className="font-mono font-bold">{remainingText}</span>
                  </div>
                )}

                {cartError && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{cartError}</span>
                  </div>
                )}

                {!isRetail && user?.role !== 'WHOLESALE_CUSTOMER' && user?.role !== 'ADMIN' && (
                  <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-start gap-2">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>
                      Wholesale checkout requires an approved Wholesale Account. You can apply or proceed with retail checkout.
                    </span>
                  </div>
                )}

                <Button
                  variant="primary"
                  fullWidth
                  className="py-3 font-bold gap-2 text-sm shadow-md"
                  onClick={handleCheckout}
                >
                  Proceed to Checkout <ArrowRight size={16} />
                </Button>

                <div className="mt-4 flex items-center justify-center gap-2 text-xs text-gray-500">
                  <ShieldCheck size={16} className="text-green-600" />
                  <span>Secure checkout with Cash on Delivery / Bank Wire</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
