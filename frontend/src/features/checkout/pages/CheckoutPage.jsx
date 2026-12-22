// frontend/src/features/checkout/pages/CheckoutPage.jsx
// Complete checkout page for Retail, Buy Now (?mode=buynow), and Wholesale purchases.

import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  ShoppingBag,
  CheckCircle2,
  Truck,
  AlertTriangle,
  Package,
  Trash2,
  Plus,
  Minus,
  ChevronRight,
  Tag,
  X,
  Banknote,
} from 'lucide-react';
import { useCart } from '../../../context/CartContext.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { placeOrder, validateCoupon } from '../../../services/orderService.js';
import { getAddresses, getStorefrontConfig } from '../../../services/storefrontService.js';
import Button from '../../../components/common/Button.jsx';
import ClothMartLogo from '../../../components/common/ClothMartLogo.jsx';

const BUY_NOW_STORAGE_KEY = 'clothmart_buy_now';
const BD_DISTRICTS = [
  'Dhaka',
  'Gazipur',
  'Narayanganj',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
  'Barishal',
  'Rangpur',
  'Mymensingh',
  'Cumilla',
  'Bogura',
];

function readBuyNowItem() {
  try {
    const raw = sessionStorage.getItem(BUY_NOW_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.variantId ? parsed : null;
  } catch {
    return null;
  }
}

export default function CheckoutPage() {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const isBuyNowMode = searchParams.get('mode') === 'buynow';

  const {
    retailItems,
    wholesaleItems,
    removePurchasedItems,
    updateRetailQty,
    updateWholesaleQty,
    removeRetailItem,
    removeWholesaleItem,
  } = useCart();

  // Isolated Buy Now item state
  const [buyNowItem, setBuyNowItem] = useState(() => (isBuyNowMode ? readBuyNowItem() : null));

  useEffect(() => {
    if (isBuyNowMode) {
      setBuyNowItem(readBuyNowItem());
    }
  }, [isBuyNowMode]);

  // Admin can toggle between Retail & Wholesale preview; customers are locked to their role's channel
  const [adminChannel, setAdminChannel] = useState(() =>
    searchParams.get('type') === 'wholesale' ? 'WHOLESALE' : 'RETAIL'
  );
  const orderType = isBuyNowMode
    ? 'RETAIL'
    : user?.role === 'WHOLESALE_CUSTOMER'
    ? 'WHOLESALE'
    : user?.role === 'CUSTOMER'
    ? 'RETAIL'
    : adminChannel;

  const isRetail = orderType === 'RETAIL';
  const cartItems = isBuyNowMode
    ? buyNowItem
      ? [buyNowItem]
      : []
    : isRetail
    ? retailItems
    : wholesaleItems;

  const itemsTotal = cartItems.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
    0
  );

  // Form State
  const [formData, setFormData] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    division: 'Dhaka',
    district: 'Dhaka',
    street: '',
    city: 'Dhaka',
    postalCode: '1212',
    notes: '',
  });
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [billingData, setBillingData] = useState({
    fullName: '',
    phone: '',
    email: '',
    district: 'Dhaka',
    city: '',
    street: '',
  });
  const [agreedTerms, setAgreedTerms] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [storeCfg, setStoreCfg] = useState({
    deliveryChargeInsideDhaka: 60,
    deliveryChargeOutsideDhaka: 120,
    freeShippingThreshold: 1500,
    wholesaleDeliveryFee: 150,
  });

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');

  useEffect(() => {
    getStorefrontConfig()
      .then((r) => {
        if (r.data) setStoreCfg((p) => ({ ...p, ...r.data }));
      })
      .catch(() => {});
    if (user) {
      getAddresses()
        .then((r) => setSavedAddresses(r.data?.addresses || []))
        .catch(() => {});
    }
  }, [user]);

  const [paymentMethod] = useState('CASH_ON_DELIVERY');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [orderSuccess, setOrderSuccess] = useState(null);

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name || '',
        phone: prev.phone || user.phone || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  // Re-clear applied coupon if subtotal drops below minimum
  useEffect(() => {
    if (appliedCoupon && itemsTotal <= 0) {
      setAppliedCoupon(null);
    }
  }, [itemsTotal, appliedCoupon]);

  const isInsideDhaka =
    (formData.district || '').toLowerCase() === 'dhaka' ||
    (formData.city || '').toLowerCase().includes('dhaka');
  const retailBaseFee = isInsideDhaka
    ? Number(storeCfg.deliveryChargeInsideDhaka || 60)
    : Number(storeCfg.deliveryChargeOutsideDhaka || 120);
  const deliveryFee =
    cartItems.length === 0
      ? 0
      : isRetail
      ? itemsTotal >= Number(storeCfg.freeShippingThreshold || 1500) && isInsideDhaka
        ? 0
        : retailBaseFee
      : Number(storeCfg.wholesaleDeliveryFee || 150);

  const couponDiscount = Number(appliedCoupon?.discountAmount || 0);
  const discountedSubtotal = Math.max(0, itemsTotal - couponDiscount);
  const grandTotal = discountedSubtotal + deliveryFee;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'district' ? { division: value, city: prev.city || value } : {}),
    }));
    if (error) setError(null);
  };

  const handleItemQtyChange = async (item, nextQty) => {
    if (nextQty < 1) return;
    if (item.stock && nextQty > item.stock) return;

    if (isBuyNowMode) {
      const updated = { ...item, quantity: nextQty };
      setBuyNowItem(updated);
      sessionStorage.setItem(BUY_NOW_STORAGE_KEY, JSON.stringify(updated));
      return;
    }

    if (isRetail) {
      await updateRetailQty(item.variantId, nextQty);
    } else {
      await updateWholesaleQty(item.variantId, nextQty);
    }
  };

  const handleRemoveItem = async (item) => {
    if (isBuyNowMode) {
      setBuyNowItem(null);
      sessionStorage.removeItem(BUY_NOW_STORAGE_KEY);
      return;
    }

    if (isRetail) {
      await removeRetailItem(item.variantId);
    } else {
      await removeWholesaleItem(item.variantId);
    }
  };

  const handleApplyCoupon = async () => {
    setCouponError('');
    const code = couponInput.trim();
    if (!code) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    try {
      setCouponLoading(true);
      const res = await validateCoupon({
        code,
        orderType,
        subtotal: itemsTotal,
      });
      setAppliedCoupon(res.data);
      setCouponInput(res.data.code);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.response?.data?.message || 'Invalid coupon code.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (cartItems.length === 0) {
      setError(`Your ${isRetail ? 'retail' : 'wholesale'} order list is empty.`);
      return;
    }

    if (!formData.fullName.trim() || !formData.phone.trim() || !formData.street.trim()) {
      setError('Please provide your full name, phone number, and street address.');
      return;
    }

    if (!agreedTerms) {
      setError('Please agree to the Terms and Conditions, Privacy Policy & Refund Policy before placing your order.');
      return;
    }

    if (!isRetail && user?.role !== 'WHOLESALE_CUSTOMER' && user?.role !== 'ADMIN') {
      setError('Wholesale checkout requires an approved Wholesale Customer account.');
      return;
    }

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
        requireReservation: !isBuyNowMode,
        items: cartItems.map((item) => ({
          variantId: item.variantId,
          quantity: item.quantity,
        })),
        shippingAddress: {
          fullName: formData.fullName.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim() || undefined,
          division: formData.district || formData.division,
          district: formData.district.trim(),
          street: formData.street.trim(),
          city: formData.city.trim() || formData.district.trim(),
          postalCode: formData.postalCode.trim() || '1212',
          billingAddress: sameAsShipping ? undefined : billingData,
        },
        paymentMethod,
        couponCode: appliedCoupon?.code || undefined,
        notes: formData.notes.trim() || null,
      };

      const res = await placeOrder(payload);
      const createdOrder = res.data;

      if (isBuyNowMode) {
        sessionStorage.removeItem(BUY_NOW_STORAGE_KEY);
        setBuyNowItem(null);
      } else {
        const orderedVariantIds = cartItems.map((i) => i.variantId);
        await removePurchasedItems(orderType, orderedVariantIds);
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
            <div className="flex justify-center mb-5">
              <ClothMartLogo variant="horizontal" size="sm" tone="light" />
            </div>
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
              Your {orderSuccess.orderType?.toLowerCase()} order has been placed successfully. A confirmation has been added to your account dashboard.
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
    <div className="bg-[#F8FAFC] min-h-screen py-8">
      <div className="container-page max-w-6xl">
        {/* Centered Header + Breadcrumb */}
        <div className="text-center mb-7">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Checkout</h1>
          <nav className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-gray-500">
            <Link to={isRetail ? '/shop/retail' : '/shop/wholesale'} className="hover:text-primary-600">
              Home
            </Link>
            <ChevronRight size={12} />
            <span className="text-primary-600 font-medium">Checkout</span>
          </nav>

          {user?.role === 'ADMIN' && !isBuyNowMode && (
            <div className="mt-4 inline-flex rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setAdminChannel('RETAIL')}
                className={`px-3 py-1 rounded text-xs font-bold transition ${
                  isRetail ? 'bg-primary-600 text-white' : 'text-gray-600'
                }`}
              >
                Retail ({retailItems.length})
              </button>
              <button
                type="button"
                onClick={() => setAdminChannel('WHOLESALE')}
                className={`px-3 py-1 rounded text-xs font-bold transition ${
                  !isRetail ? 'bg-gray-900 text-white' : 'text-gray-600'
                }`}
              >
                Wholesale ({wholesaleItems.length})
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 flex items-center gap-3 text-sm font-semibold">
            <AlertTriangle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {cartItems.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-12 text-center shadow-sm">
            <ShoppingBag size={40} className="mx-auto text-gray-300 mb-3" />
            <h2 className="text-lg font-bold text-gray-900 mb-1">
              {isBuyNowMode ? 'No Buy Now item selected' : `Your ${isRetail ? 'retail' : 'wholesale'} cart is empty`}
            </h2>
            <p className="text-sm text-gray-500 mb-6">
              Browse our clothing collection and select a product before checking out.
            </p>
            <Link to={isRetail ? '/shop/retail' : '/shop/wholesale'}>
              <Button variant="primary">Browse Products</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* ── LEFT COLUMN (Order Review, Shipping Address, Billing Address) ── */}
            <div className="lg:col-span-7 space-y-5">
              {/* 1. Order Review */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-gray-900 border-l-4 border-primary-600 pl-2.5">
                    Order review
                  </h2>
                  {isBuyNowMode && (
                    <span className="text-[11px] font-semibold bg-primary-50 text-primary-700 px-2.5 py-0.5 rounded-full">
                      Express Buy Now
                    </span>
                  )}
                </div>

                <div className="divide-y divide-gray-100">
                  {cartItems.map((item) => (
                    <div key={item.variantId} className="py-3 first:pt-0 last:pb-0 flex items-center gap-4">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-14 h-16 rounded-lg object-cover border border-gray-200 shrink-0 bg-gray-50"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{item.name}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Size: <span className="font-medium text-gray-700">{item.size}</span>
                          {item.color && (
                            <> · Color: <span className="font-medium text-gray-700">{item.color}</span></>
                          )}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <span className="text-xs text-gray-500">Qty:</span>
                          <div className="inline-flex items-center border border-gray-200 rounded-md bg-gray-50">
                            <button
                              type="button"
                              onClick={() => handleItemQtyChange(item, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                              aria-label="Decrease quantity"
                              className="px-2 py-1 text-gray-600 hover:bg-gray-200 disabled:opacity-40"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="px-2.5 text-xs font-bold text-gray-900">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => handleItemQtyChange(item, item.quantity + 1)}
                              disabled={item.stock && item.quantity >= item.stock}
                              aria-label="Increase quantity"
                              className="px-2 py-1 text-gray-600 hover:bg-gray-200 disabled:opacity-40"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-gray-900">
                            ৳{(Number(item.price) * Number(item.quantity)).toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item)}
                        aria-label="Remove item"
                        className="p-2 rounded-lg text-primary-600 hover:bg-primary-50 transition shrink-0"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Shipping Address */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-sm font-bold text-gray-900 border-l-4 border-primary-600 pl-2.5">
                    Shipping Address
                  </h2>
                  {savedAddresses.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {savedAddresses.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() =>
                            setFormData((p) => ({
                              ...p,
                              fullName: a.recipientName,
                              phone: a.phone,
                              division: a.division,
                              district: a.district,
                              city: a.city,
                              street: a.street,
                              postalCode: a.postalCode || '1212',
                            }))
                          }
                          className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-gray-100 hover:bg-primary-50 text-gray-700 hover:text-primary-700 border border-gray-200"
                        >
                          Use {a.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <input
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    placeholder="Full Name *"
                    required
                    className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-primary-600 focus:outline-none"
                  />
                  <div className="flex rounded-lg border border-gray-300 overflow-hidden focus-within:border-primary-600">
                    <span className="inline-flex items-center px-3 bg-gray-50 text-xs font-semibold text-gray-600 border-r border-gray-300">
                      +88
                    </span>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="017XXXXXXXX *"
                      required
                      className="w-full px-3 py-2.5 text-sm text-gray-900 focus:outline-none"
                    />
                  </div>
                </div>

                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Email address"
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-primary-600 focus:outline-none"
                />

                <input
                  type="text"
                  name="street"
                  value={formData.street}
                  onChange={handleChange}
                  placeholder="ex: House no. / building / street / area *"
                  required
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-primary-600 focus:outline-none"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <select
                    name="district"
                    value={formData.district}
                    onChange={handleChange}
                    aria-label="District"
                    className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 bg-white focus:border-primary-600 focus:outline-none"
                  >
                    {BD_DISTRICTS.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                    placeholder="City / Thana (Optional)"
                    className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-primary-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* 3. Billing Address */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-gray-900 border-l-4 border-primary-600 pl-2.5">
                    Billing Address
                  </h2>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sameAsShipping}
                      onChange={(e) => setSameAsShipping(e.target.checked)}
                      className="rounded text-primary-600 focus:ring-primary-500"
                    />
                    Same as shipping address
                  </label>
                </div>

                {!sameAsShipping && (
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <input
                        type="text"
                        value={billingData.fullName}
                        onChange={(e) => setBillingData((p) => ({ ...p, fullName: e.target.value }))}
                        placeholder="Your Full Name *"
                        className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:border-primary-600 focus:outline-none"
                      />
                      <input
                        type="tel"
                        value={billingData.phone}
                        onChange={(e) => setBillingData((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="017XXXXXXXX"
                        className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:border-primary-600 focus:outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={billingData.street}
                      onChange={(e) => setBillingData((p) => ({ ...p, street: e.target.value }))}
                      placeholder="ex: House no. / building / street / area"
                      className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm focus:border-primary-600 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* ── RIGHT COLUMN (Payment, Coupon, Summary, Notes, Place Order) ── */}
            <div className="lg:col-span-5 space-y-5">
              {/* 1. Payment Method */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-3">
                <h2 className="text-sm font-bold text-gray-900 border-l-4 border-primary-600 pl-2.5">
                  Payment method
                </h2>
                <div className="rounded-lg border-2 border-primary-600 bg-primary-50/20 px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Banknote size={18} className="text-primary-600 shrink-0" />
                    <div>
                      <span className="text-sm font-semibold text-gray-900 block">Cash On Delivery</span>
                      <span className="text-[11px] text-gray-500">Pay in cash when your parcel arrives</span>
                    </div>
                  </div>
                  <CheckCircle2 size={18} className="text-primary-600 shrink-0" />
                </div>
              </div>

              {/* 2. Coupon or Gift Voucher */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                    <Tag size={14} className="text-primary-600" />
                    Have any coupon or gift voucher?
                  </h2>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value);
                      if (couponError) setCouponError('');
                    }}
                    placeholder="Enter Coupon"
                    disabled={Boolean(appliedCoupon)}
                    className="flex-1 rounded-lg border border-gray-300 px-3.5 py-2 text-sm text-gray-900 focus:border-primary-600 focus:outline-none disabled:bg-gray-50"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput('');
                      }}
                      className="px-3.5 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 inline-flex items-center gap-1"
                    >
                      <X size={14} /> Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      disabled={couponLoading}
                      className="px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold transition disabled:opacity-50 shrink-0"
                    >
                      {couponLoading ? 'Applying...' : 'Apply coupon'}
                    </button>
                  )}
                </div>
                {appliedCoupon && (
                  <p className="text-xs font-semibold text-emerald-700">
                    Coupon {appliedCoupon.code} applied (-৳{Number(appliedCoupon.discountAmount).toLocaleString()})
                  </p>
                )}
                {couponError && (
                  <p className="text-xs font-medium text-red-600">{couponError}</p>
                )}
              </div>

              {/* 3. Order Totals Summary */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-2.5 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Sub total</span>
                  <span className="font-semibold text-gray-900">{itemsTotal.toLocaleString()} BDT</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon discount</span>
                    <span className="font-semibold">-{couponDiscount.toLocaleString()} BDT</span>
                  </div>
                )}
                <div className="flex justify-between text-gray-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Truck size={14} className="text-gray-400" /> Delivery cost
                  </span>
                  <span className="font-semibold text-gray-900">
                    {deliveryFee === 0 ? '0 BDT' : `${deliveryFee.toLocaleString()} BDT`}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-gray-100 flex justify-between text-base font-bold text-gray-900">
                  <span>Total</span>
                  <span>{grandTotal.toLocaleString()} BDT</span>
                </div>
              </div>

              {/* 4. Special Notes (Optional) */}
              <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm space-y-2.5">
                <h2 className="text-sm font-bold text-gray-900 border-l-4 border-primary-600 pl-2.5">
                  Special notes <span className="font-normal text-gray-400 text-xs">(Optional)</span>
                </h2>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  maxLength={90}
                  rows={3}
                  placeholder="Delivery instructions or preferred call time..."
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900 focus:border-primary-600 focus:outline-none resize-none"
                />
                <p className="text-[11px] text-gray-400">{formData.notes.length} / 90 characters</p>
              </div>

              {/* 5. Terms & Place Order Button */}
              <div className="space-y-4">
                <label className="flex items-start gap-2.5 text-xs text-gray-600 cursor-pointer leading-relaxed">
                  <input
                    type="checkbox"
                    checked={agreedTerms}
                    onChange={(e) => {
                      setAgreedTerms(e.target.checked);
                      if (error) setError(null);
                    }}
                    className="mt-0.5 rounded text-primary-600 focus:ring-primary-500"
                  />
                  <span>
                    I have read and agree to the{' '}
                    <Link to="/page/terms" className="text-primary-600 font-medium hover:underline">
                      Terms and Conditions
                    </Link>
                    ,{' '}
                    <Link to="/page/privacy-policy" className="text-primary-600 font-medium hover:underline">
                      Privacy Policy
                    </Link>{' '}
                    &amp;{' '}
                    <Link to="/page/return-policy" className="text-primary-600 font-medium hover:underline">
                      Refund and Return Policy
                    </Link>
                    .
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-6 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-bold uppercase tracking-wider shadow-md transition disabled:opacity-60"
                >
                  {submitting ? 'Placing Order...' : 'Place Order'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
