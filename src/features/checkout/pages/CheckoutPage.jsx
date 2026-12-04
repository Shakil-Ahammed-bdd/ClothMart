// frontend/src/features/checkout/pages/CheckoutPage.jsx
// Complete checkout page for Retail and Wholesale purchases.

import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShoppingBag,
  CheckCircle2,
  Truck,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Package,
} from 'lucide-react';
import { useCart } from '../../../context/CartContext.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { placeOrder } from '../../../services/orderService.js';
import Button from '../../../components/common/Button.jsx';
import Input from '../../../components/common/Input.jsx';

export default function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const {
    retailItems,
    wholesaleItems,
    retailTotalAmount,
    wholesaleTotalAmount,
    clearRetailCart,
    clearWholesaleCart,
  } = useCart();

  // Admin can toggle between Retail & Wholesale preview; customers are strictly locked to their role's channel
  const [adminChannel, setAdminChannel] = useState(() =>
    searchParams.get('type') === 'wholesale' ? 'WHOLESALE' : 'RETAIL'
  );
  const orderType =
    user?.role === 'WHOLESALE_CUSTOMER'
      ? 'WHOLESALE'
      : user?.role === 'CUSTOMER'
      ? 'RETAIL'
      : adminChannel;

  const isRetail = orderType === 'RETAIL';
  const cartItems = isRetail ? retailItems : wholesaleItems;
  const itemsTotal = isRetail ? retailTotalAmount : wholesaleTotalAmount;

  // Form State
  const [formData, setFormData] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    street: '',
    city: 'Dhaka',
    postalCode: '1212',
    notes: '',
  });

  const [paymentMethod, setPaymentMethod] = useState('CASH_ON_DELIVERY');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [orderSuccess, setOrderSuccess] = useState(null);

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name || '',
        phone: prev.phone || user.phone || '',
      }));
    }
  }, [user]);

  const deliveryFee = isRetail ? (itemsTotal > 1500 ? 0 : 60) : 150;
  const grandTotal = itemsTotal + deliveryFee;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    // Validation
    if (cartItems.length === 0) {
      setError(`Your ${isRetail ? 'retail' : 'wholesale'} cart is empty.`);
      return;
    }

    if (!formData.fullName.trim() || !formData.phone.trim() || !formData.street.trim()) {
      setError('Please provide recipient name, phone number, and street address.');
      return;
    }

    // Role check for wholesale
    if (!isRetail && user?.role !== 'WHOLESALE_CUSTOMER' && user?.role !== 'ADMIN') {
      setError('Wholesale checkout requires an approved Wholesale Customer account.');
      return;
    }

    // Client-side MOQ check for wholesale orders before API call
    if (!isRetail) {
      for (const item of cartItems) {
        const moq = parseInt(item.moq, 10) || 1;
        if (item.quantity < moq) {
          setError(`"${item.name}" requires a minimum order quantity (MOQ) of ${moq} units.`);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        orderType,
        items: cartItems.map((item) => ({
          variantId: item.variantId,
          quantity: item.quantity,
        })),
        shippingAddress: {
          fullName: formData.fullName.trim(),
          phone: formData.phone.trim(),
          street: formData.street.trim(),
          city: formData.city.trim(),
          postalCode: formData.postalCode.trim(),
        },
        paymentMethod,
        notes: formData.notes.trim() || null,
      };

      const res = await placeOrder(payload);
      const createdOrder = res.data;

      // Clear the respective cart upon successful order placement
      if (isRetail) {
        clearRetailCart();
      } else {
        clearWholesaleCart();
      }

      setOrderSuccess(createdOrder);
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to complete order checkout';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Success Confirmation View
  if (orderSuccess) {
    return (
      <div className="bg-gray-50 min-h-screen py-16">
        <div className="container-page max-w-xl">
          <div className="card p-8 sm:p-12 text-center shadow-lg">
            <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
              <CheckCircle2 size={44} />
            </div>

            <div className="inline-block bg-green-50 text-green-800 text-xs font-bold px-3 py-1 rounded-full mb-3 uppercase tracking-wider">
              Order Confirmed (#{orderSuccess.id})
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight mb-2">
              Thank You for Your Order!
            </h1>

            <p className="text-sm text-gray-600 mb-6 leading-relaxed">
              Your {orderSuccess.orderType?.toLowerCase()} order has been placed successfully. A notification has been sent to your account dashboard.
            </p>

            <div className="bg-gray-50 rounded-xl p-5 text-left text-xs sm:text-sm text-gray-700 space-y-2.5 mb-8 border border-gray-200">
              <div className="flex justify-between">
                <span className="text-gray-500">Order Number:</span>
                <span className="font-bold text-gray-900">#{orderSuccess.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Order Channel:</span>
                <span className="font-bold text-gray-900">{orderSuccess.orderType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Payment Mode:</span>
                <span className="font-bold text-gray-900">{orderSuccess.paymentMethod?.replace(/_/g, ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Delivery Address:</span>
                <span className="font-semibold text-gray-900 text-right">
                  {orderSuccess.shippingAddress?.street}, {orderSuccess.shippingAddress?.city}
                </span>
              </div>
              <div className="pt-2 border-t border-gray-200 flex justify-between font-black text-sm">
                <span>Total Amount:</span>
                <span className="text-primary-600">৳{Number(orderSuccess.totalAmount).toLocaleString()}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Link to="/orders" className="flex-1">
                <Button variant="primary" fullWidth className="font-bold gap-2">
                  <Package size={16} /> View My Orders
                </Button>
              </Link>
              <Link to={isRetail ? '/shop/retail' : '/shop/wholesale'} className="flex-1">
                <Button variant="secondary" fullWidth className="font-bold">
                  Continue Shopping
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen py-10">
      <div className="container-page max-w-6xl">
        {/* Header */}
        <div className="pb-6 border-b border-gray-200 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              Order Checkout
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Provide your delivery information and finalize your purchase.
            </p>
          </div>

          {/* Switch Order Channel (Admin only) */}
          {user?.role === 'ADMIN' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAdminChannel('RETAIL')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition ${
                  orderType === 'RETAIL'
                    ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                    : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                }`}
              >
                Retail Checkout ({retailItems.length})
              </button>
              <button
                type="button"
                onClick={() => setAdminChannel('WHOLESALE')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition ${
                  orderType === 'WHOLESALE'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                    : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                }`}
              >
                Wholesale Checkout ({wholesaleItems.length})
              </button>
            </div>
          ) : (
            <span className={`text-xs px-3 py-1.5 rounded-lg font-bold uppercase ${
              isRetail ? 'bg-primary-50 text-primary-700' : 'bg-indigo-50 text-indigo-700'
            }`}>
              {isRetail ? 'Retail Checkout' : 'Wholesale Bulk Checkout'}
            </span>
          )}
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-start gap-3">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold">Checkout Notice: </strong>
              <span>{error}</span>
            </div>
          </div>
        )}

        {cartItems.length === 0 ? (
          <div className="card p-12 text-center max-w-md mx-auto">
            <ShoppingBag size={40} className="text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-900 mb-2">
              No items in your {isRetail ? 'Retail' : 'Wholesale'} Cart
            </h3>
            <p className="text-xs text-gray-500 mb-6">
              Please add items to your cart before proceeding to checkout.
            </p>
            <Link to="/cart">
              <Button variant="primary">Return to Cart</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Shipping & Payment Details (Left 2 cols) */}
            <div className="lg:col-span-2 space-y-6">
              {/* Delivery Address Card */}
              <div className="card p-6">
                <div className="flex items-center gap-3 pb-4 mb-6 border-b border-gray-100 text-gray-900 font-bold text-base">
                  <div className="w-8 h-8 rounded-lg bg-primary-100 text-primary-700 flex items-center justify-center">
                    <Truck size={18} />
                  </div>
                  <span>1. Shipping & Contact Details</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Recipient Full Name <span className="text-red-500">*</span>
                    </label>
                    <Input
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      placeholder="e.g. Tanvir Hossain"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Phone Number (BD) <span className="text-red-500">*</span>
                    </label>
                    <Input
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="017XXXXXXXX"
                      required
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Street Address & Apartment <span className="text-red-500">*</span>
                    </label>
                    <Input
                      name="street"
                      value={formData.street}
                      onChange={handleChange}
                      placeholder="House 12, Road 4, Sector 7, Uttara"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">City</label>
                    <Input
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      placeholder="Dhaka"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Postal Code</label>
                    <Input
                      name="postalCode"
                      value={formData.postalCode}
                      onChange={handleChange}
                      placeholder="1230"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-700 mb-1">
                      Delivery Instructions / Notes (Optional)
                    </label>
                    <textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleChange}
                      rows={2}
                      className="input text-xs"
                      placeholder="Leave at reception, call before arrival, etc."
                    />
                  </div>
                </div>
              </div>

              {/* Payment Method Card */}
              <div className="card p-6">
                <div className="flex items-center gap-3 pb-4 mb-6 border-b border-gray-100 text-gray-900 font-bold text-base">
                  <div className="w-8 h-8 rounded-lg bg-green-100 text-green-700 flex items-center justify-center">
                    <ShieldCheck size={18} />
                  </div>
                  <span>2. Select Payment Method</span>
                </div>

                <div className="space-y-3">
                  <label className="flex items-start gap-3 p-4 rounded-xl border border-gray-200 cursor-pointer hover:bg-gray-50 transition">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="CASH_ON_DELIVERY"
                      checked={paymentMethod === 'CASH_ON_DELIVERY'}
                      onChange={() => setPaymentMethod('CASH_ON_DELIVERY')}
                      className="mt-1 text-primary-600 focus:ring-primary-500"
                    />
                    <div>
                      <div className="text-sm font-bold text-gray-900">Cash on Delivery (COD)</div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        Pay upon delivery across Bangladesh. Available for both retail and wholesale orders.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 p-4 rounded-xl border border-gray-200 cursor-pointer hover:bg-gray-50 transition">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="BANK_TRANSFER"
                      checked={paymentMethod === 'BANK_TRANSFER'}
                      onChange={() => setPaymentMethod('BANK_TRANSFER')}
                      className="mt-1 text-primary-600 focus:ring-primary-500"
                    />
                    <div>
                      <div className="text-sm font-bold text-gray-900">Direct Bank Wire / BEFTN</div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        Recommended for large commercial wholesale volumes. Bank routing details sent via invoice.
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            </div>

            {/* Order Review & Submit (Right 1 col) */}
            <div className="space-y-6">
              <div className="card p-6">
                <h3 className="text-base font-bold text-gray-900 mb-4 pb-3 border-b border-gray-100 flex items-center justify-between">
                  <span>Order Items</span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase ${
                    isRetail ? 'bg-primary-50 text-primary-700' : 'bg-indigo-50 text-indigo-700'
                  }`}>
                    {isRetail ? 'Retail' : 'Wholesale'}
                  </span>
                </h3>

                <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto mb-4">
                  {cartItems.map((item) => {
                    const price = isRetail ? item.price : (item.wholesalePrice || item.price);
                    return (
                      <div key={item.variantId} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-semibold text-gray-900 line-clamp-1">{item.name}</div>
                          <div className="text-gray-500">
                            {item.size} • {item.color} • x{item.quantity}
                          </div>
                        </div>
                        <div className="font-bold text-gray-900">
                          ৳{(price * item.quantity).toLocaleString()}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2.5 text-xs text-gray-600 pt-3 border-t border-gray-100 mb-6">
                  <div className="flex justify-between">
                    <span>Items Subtotal</span>
                    <span className="font-bold text-gray-900">৳{itemsTotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping Fee</span>
                    <span className="font-bold text-green-600">
                      {deliveryFee === 0 ? 'FREE' : `৳${deliveryFee}`}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-gray-100 flex justify-between text-base font-black text-gray-900">
                    <span>Grand Total</span>
                    <span className="text-primary-600">৳{grandTotal.toLocaleString()}</span>
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  fullWidth
                  disabled={submitting}
                  className="py-3 font-bold gap-2 text-sm shadow-md"
                >
                  {submitting ? 'Processing Order...' : `Confirm & Place Order (৳${grandTotal.toLocaleString()})`}
                  <ArrowRight size={16} />
                </Button>

                <p className="text-[11px] text-gray-400 text-center mt-3">
                  By clicking Place Order, your inventory is reserved atomically.
                </p>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
