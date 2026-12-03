// frontend/src/features/cart/pages/CartPage.jsx
// Cart Page with separate Retail and Wholesale shopping carts.

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Building2, Trash2, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import { useCart } from '../../../context/CartContext.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import Button from '../../../components/common/Button.jsx';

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
  } = useCart();

  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  // Active tab: 'retail' or 'wholesale'
  const [activeTab, setActiveTab] = useState(() => (wholesaleItems.length > 0 && retailItems.length === 0 ? 'wholesale' : 'retail'));

  const isRetail = activeTab === 'retail';
  const currentItems = isRetail ? retailItems : wholesaleItems;
  const totalAmount = isRetail ? retailTotalAmount : wholesaleTotalAmount;
  const totalItemsCount = isRetail ? retailTotalItems : wholesaleTotalItems;

  const handleCheckout = () => {
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: { pathname: '/checkout', search: `?type=${activeTab}` },
          checkoutNotice: true,
        },
      });
      return;
    }
    navigate(`/checkout?type=${activeTab}`);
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

          {/* Cart Channel Tabs */}
          <div className="inline-flex p-1 bg-gray-200 rounded-xl">
            <button
              onClick={() => setActiveTab('retail')}
              className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition ${
                activeTab === 'retail'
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
                activeTab === 'wholesale'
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
                            src={item.image || 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=120'}
                            alt={item.name}
                            className="w-16 h-16 object-cover rounded-lg border border-gray-200 shrink-0"
                          />
                          <div>
                            <h4 className="text-sm font-bold text-gray-900">{item.name}</h4>
                            <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
                              <span>Size: <strong className="text-gray-800">{item.size}</strong></span>
                              <span>•</span>
                              <span>Color: <strong className="text-gray-800">{item.color}</strong></span>
                            </div>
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
                              onClick={() => {
                                const newQty = item.quantity - (isRetail ? 1 : Math.max(1, Math.floor(moq / 2)));
                                if (isRetail) updateRetailQty(item.variantId, newQty);
                                else updateWholesaleQty(item.variantId, newQty);
                              }}
                              className="px-3 py-1.5 text-gray-600 hover:bg-gray-100 font-bold text-sm"
                            >
                              -
                            </button>
                            <span className="px-3 py-1.5 text-xs font-bold text-gray-900 min-w-8 text-center">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => {
                                const newQty = item.quantity + (isRetail ? 1 : Math.max(1, Math.floor(moq / 2)));
                                if (isRetail) updateRetailQty(item.variantId, newQty);
                                else updateWholesaleQty(item.variantId, newQty);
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
