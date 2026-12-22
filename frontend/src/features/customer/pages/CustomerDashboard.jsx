// frontend/src/features/customer/pages/CustomerDashboard.jsx
// Complete User Profile & Account Portal matching the reference screenshots.
// Connected to live PostgreSQL APIs: Orders, Wishlist, Coupons, Addresses, Payments,
// Reviews, Support Tickets, Profile/Avatar Upload, Password Change, and Account Deletion.

import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  ShoppingCart,
  Heart,
  Ticket,
  MapPin,
  CreditCard,
  Star,
  MessageSquare,
  Settings,
  KeyRound,
  Trash2,
  LogOut,
  ArrowRight,
  ShoppingBag,
  Package,
  Truck,
  Plus,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Wallet,
  Calendar,
  UserRound,
} from 'lucide-react';
import MobileAccountMenu from '../components/MobileAccountMenu.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useCart } from '../../../context/CartContext.jsx';
import { useWishlist } from '../../../context/WishlistContext.jsx';
import * as authApi from '../../../services/authApi.js';
import * as orderService from '../../../services/orderService.js';
import * as storefrontService from '../../../services/storefrontService.js';
import Loader from '../../../components/common/Loader.jsx';
import Button from '../../../components/common/Button.jsx';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../../../utils/productImage.js';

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

const SIDEBAR_TABS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'orders', label: 'My orders', icon: ShoppingCart },
  { id: 'wishlist', label: "Wishlist's", icon: Heart },
  { id: 'coupons', label: 'Promo/ Coupon', icon: Ticket },
  { id: 'address', label: 'Address', icon: MapPin },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'reviews', label: 'Product reviews', icon: Star },
  { id: 'tickets', label: 'Support tickets', icon: MessageSquare },
  { id: 'profile', label: 'Manage profile', icon: Settings },
  { id: 'password', label: 'Change Password', icon: KeyRound },
  { id: 'delete', label: 'Delete My Account', icon: Trash2 },
];

export default function CustomerDashboard() {
  const { user, logout, refreshUser, isWholesale } = useAuth();
  const { retailTotalItems, wholesaleTotalItems } = useCart();
  const { items: wishlistItems, count: wishlistCount, toggleWishlist, clearWishlist } = useWishlist();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [mobileAccountMenuOpen, setMobileAccountMenuOpen] = useState(false);

  const activeTab = searchParams.get('tab') || 'dashboard';
  const setActiveTab = (tabId) => {
    setSearchParams({ tab: tabId });
  };

  // Shared data state
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [appliedCoupons, setAppliedCoupons] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Order details modal
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Address form drawer
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: user?.name || '',
    phone: user?.phone || '',
    district: 'Dhaka',
    city: '',
    street: '',
    postalCode: '1200',
    isDefault: true,
  });
  const [addrMsg, setAddrMsg] = useState('');
  const [addrErr, setAddrErr] = useState('');

  // Support ticket view
  const [showCreateTicket, setShowCreateTicket] = useState(false);
  const [ticketForm, setTicketForm] = useState({
    subject: '',
    category: 'Order Issue',
    message: '',
  });
  const [ticketMsg, setTicketMsg] = useState('');
  const [ticketErr, setTicketErr] = useState('');

  // Manage profile state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
  });
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [profSaving, setProfSaving] = useState(false);
  const [profMsg, setProfMsg] = useState('');
  const [profErr, setProfErr] = useState('');
  const [editingPhone, setEditingPhone] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);

  // Change password state
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPw, setShowPw] = useState({ current: false, next: false, confirm: false });
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Delete account state
  const [deleteUnderstood, setDeleteUnderstood] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteErr, setDeleteErr] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Coupon copy feedback
  const [copiedCode, setCopiedCode] = useState('');

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        phone: user.phone || '',
        email: user.email || '',
      });
      setAddrForm((p) => ({
        ...p,
        fullName: p.fullName || user.name || '',
        phone: p.phone || user.phone || '',
      }));
    }
  }, [user]);

  const loadAccountData = useCallback(async () => {
    try {
      setDataLoading(true);
      const [ordersRes, addrRes, revRes, ticketRes, couponRes] = await Promise.allSettled([
        orderService.getMyOrders({ limit: 50 }),
        storefrontService.getAddresses(),
        storefrontService.getMyReviews(),
        storefrontService.getMySupportTickets(),
        orderService.getAvailableCoupons(),
      ]);

      if (ordersRes.status === 'fulfilled') {
        setOrders(ordersRes.value?.data?.orders || ordersRes.value?.data || []);
      }
      if (addrRes.status === 'fulfilled') {
        setAddresses(addrRes.value?.data?.addresses || []);
      }
      if (revRes.status === 'fulfilled') {
        setReviews(revRes.value?.data?.reviews || revRes.value?.data || []);
      }
      if (ticketRes.status === 'fulfilled') {
        setTickets(ticketRes.value?.data?.tickets || ticketRes.value?.data || []);
      }
      if (couponRes.status === 'fulfilled') {
        setAvailableCoupons(couponRes.value?.data?.availableCoupons || []);
        setAppliedCoupons(couponRes.value?.data?.appliedCoupons || []);
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  // Derived metrics from real DB records
  const totalOrdersCount = orders.length;
  const runningOrdersCount = orders.filter(
    (o) => o.status !== 'CANCELLED' && o.deliveryStatus !== 'DELIVERED'
  ).length;
  const cartCount = isWholesale ? wholesaleTotalItems : retailTotalItems;
  const nonCancelledOrders = orders.filter((o) => o.status !== 'CANCELLED');
  const totalSpent = nonCancelledOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);

  const now = new Date();
  const thisMonthSpent = nonCancelledOrders
    .filter((o) => {
      const d = new Date(o.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((s, o) => s + Number(o.totalAmount || 0), 0);

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const lastSixMonthsSpent = nonCancelledOrders
    .filter((o) => new Date(o.createdAt) >= sixMonthsAgo)
    .reduce((s, o) => s + Number(o.totalAmount || 0), 0);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfMsg('');
    setProfErr('');
    try {
      setAvatarUploading(true);
      await authApi.uploadAvatar(file);
      await refreshUser();
      setProfMsg('Profile photo updated successfully.');
    } catch (err) {
      setProfErr(err.response?.data?.message || 'Failed to upload profile photo.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfMsg('');
    setProfErr('');
    try {
      setProfSaving(true);
      await authApi.updateProfile({
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim() || undefined,
        email: profileForm.email.trim(),
      });
      await refreshUser();
      setEditingPhone(false);
      setEditingEmail(false);
      setProfMsg('Profile information saved successfully.');
    } catch (err) {
      setProfErr(
        err.response?.data?.errors?.[0]?.msg ||
          err.response?.data?.message ||
          'Could not update profile.'
      );
    } finally {
      setProfSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwErr('New password and confirm password do not match.');
      return;
    }
    try {
      setPwSaving(true);
      await authApi.changePassword(pwForm.currentPassword, pwForm.newPassword);
      setPwMsg('Password updated successfully.');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwErr(
        err.response?.data?.errors?.[0]?.msg ||
          err.response?.data?.message ||
          'Could not change password.'
      );
    } finally {
      setPwSaving(false);
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    setAddrMsg('');
    setAddrErr('');
    try {
      await storefrontService.createAddress({
        label: addrForm.label,
        fullName: addrForm.fullName || user?.name,
        phone: addrForm.phone || user?.phone || '01700000000',
        division: addrForm.district,
        district: addrForm.district,
        city: addrForm.city || addrForm.district,
        street: addrForm.street,
        postalCode: addrForm.postalCode || '1200',
        isDefault: addrForm.isDefault,
      });
      setAddrForm((p) => ({ ...p, city: '', street: '' }));
      setShowAddressForm(false);
      setAddrMsg('Address saved to your Address Book.');
      const res = await storefrontService.getAddresses();
      setAddresses(res.data?.addresses || []);
    } catch (err) {
      setAddrErr(err.response?.data?.message || 'Could not save address.');
    }
  };

  const handleSetDefaultAddress = async (addr) => {
    try {
      await storefrontService.updateAddress(addr.id, { isDefault: true });
      const res = await storefrontService.getAddresses();
      setAddresses(res.data?.addresses || []);
    } catch {
      // ignore
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await storefrontService.deleteAddress(id);
      const res = await storefrontService.getAddresses();
      setAddresses(res.data?.addresses || []);
    } catch {
      // ignore
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setTicketMsg('');
    setTicketErr('');
    if (!ticketForm.subject.trim() || !ticketForm.message.trim()) {
      setTicketErr('Please provide both a ticket title and description.');
      return;
    }
    try {
      await storefrontService.createSupportTicket({
        name: user?.name || 'Customer',
        email: user?.email || '',
        phone: user?.phone || undefined,
        subject: `[${ticketForm.category}] ${ticketForm.subject.trim()}`,
        message: ticketForm.message.trim(),
      });
      setTicketForm({ subject: '', category: 'Order Issue', message: '' });
      setShowCreateTicket(false);
      setTicketMsg('Support ticket submitted successfully.');
      const res = await storefrontService.getMySupportTickets();
      setTickets(res.data?.tickets || res.data || []);
    } catch (err) {
      setTicketErr(err.response?.data?.message || 'Could not submit support ticket.');
    }
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    setDeleteErr('');
    if (!deleteUnderstood) {
      setDeleteErr('Please confirm that you understand this action cannot be undone.');
      return;
    }
    if (!deletePassword) {
      setDeleteErr('Please enter your current password to confirm account deletion.');
      return;
    }
    try {
      setDeletingAccount(true);
      await authApi.deleteAccount(deletePassword);
      logout();
      navigate('/');
    } catch (err) {
      setDeleteErr(err.response?.data?.message || 'Could not delete account.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const copyCoupon = (code) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 1800);
  };

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-16">
      <div className="container-page max-w-7xl pt-5 sm:pt-7">
        {/* Top Gradient Banner (Desktop only; mobile opens directly into KPI cards per Reference Image 1) */}
        <div className="hidden lg:block h-32 sm:h-44 rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600 shadow-sm relative overflow-hidden">
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_top_right,_white,_transparent_60%)]" />
        </div>

        {/* Main Floating Sidebar + Content Shell */}
        <div className="flex flex-col lg:flex-row gap-6 items-start mt-1 lg:-mt-20 lg:px-4 relative z-10">
          {/* LEFT SIDEBAR (Desktop only; mobile uses slide-over MobileAccountMenu) */}
          <aside className="hidden lg:block w-full lg:w-64 shrink-0 bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
            {/* Dark Charcoal User Header */}
            <div className="bg-[#262626] text-white p-4 flex items-center gap-3">
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-11 h-11 rounded-full object-cover border border-white/20 shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-white/15 text-white flex items-center justify-center font-bold text-base shrink-0">
                  {(user?.name || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{user?.name}</p>
                <p className="text-[11px] text-gray-300 truncate">{user?.email}</p>
                {isWholesale && (
                  <span className="inline-block mt-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-500/30 text-indigo-200">
                    Wholesale Approved
                  </span>
                )}
              </div>
            </div>

            {/* Navigation Items */}
            <nav className="p-2.5 space-y-0.5" aria-label="Profile navigation">
              {SIDEBAR_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition ${
                      active
                        ? 'bg-[#262626] text-white font-semibold shadow-sm'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon size={15} strokeWidth={1.8} />
                      <span>{tab.label}</span>
                    </span>
                    {active && <ArrowRight size={14} />}
                  </button>
                );
              })}

              <div className="pt-2 mt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-[#262626] hover:bg-black text-white rounded-xl py-2.5 text-xs font-semibold transition"
                >
                  <LogOut size={14} /> Logout
                </button>
              </div>
            </nav>
          </aside>

          {/* RIGHT CONTENT AREA */}
          <main className="flex-1 w-full lg:pt-24 space-y-6 min-w-0">
            {dataLoading && activeTab === 'dashboard' ? (
              <Loader message="Loading your account dashboard..." />
            ) : (
              <>
                {/* ── 1. DASHBOARD ── */}
                {activeTab === 'dashboard' && (
                  <div className="space-y-6">
                    {/* 6 Pastel Gradient Metric Cards (2 columns on mobile per Reference Image 1) */}
                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                      <div className="rounded-xl p-5 bg-gradient-to-br from-blue-50 via-white to-indigo-50 border border-gray-100 shadow-sm flex items-center justify-between">
                        <div>
                          <p className="text-2xl font-black text-gray-900">{totalOrdersCount}</p>
                          <p className="text-xs text-gray-500 mt-1">Total order placed</p>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                          <ShoppingBag size={20} />
                        </div>
                      </div>

                      <div className="rounded-xl p-5 bg-gradient-to-br from-amber-50 via-white to-orange-50 border border-gray-100 shadow-sm flex items-center justify-between">
                        <div>
                          <p className="text-2xl font-black text-gray-900">{runningOrdersCount}</p>
                          <p className="text-xs text-gray-500 mt-1">Running orders</p>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
                          <Package size={20} />
                        </div>
                      </div>

                      <div className="rounded-xl p-5 bg-gradient-to-br from-emerald-50 via-white to-teal-50 border border-gray-100 shadow-sm flex items-center justify-between">
                        <div>
                          <p className="text-2xl font-black text-gray-900">{cartCount}</p>
                          <p className="text-xs text-gray-500 mt-1">Items in cart</p>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                          <ShoppingCart size={20} />
                        </div>
                      </div>

                      <div className="rounded-xl p-5 bg-gradient-to-br from-orange-50 via-white to-rose-50 border border-gray-100 shadow-sm flex items-center justify-between">
                        <div>
                          <p className="text-2xl font-black text-gray-900">{wishlistCount}</p>
                          <p className="text-xs text-gray-500 mt-1">Product in wishlist&apos;s</p>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-orange-500 text-white flex items-center justify-center shadow-sm">
                          <Heart size={20} />
                        </div>
                      </div>

                      <div className="rounded-xl p-5 bg-gradient-to-br from-sky-50 via-white to-cyan-50 border border-gray-100 shadow-sm flex items-center justify-between">
                        <div>
                          <p className="text-2xl font-black text-gray-900">
                            ৳{totalSpent.toLocaleString()}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">Amount spent</p>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-sky-500 text-white flex items-center justify-center shadow-sm font-black text-lg">
                          ৳
                        </div>
                      </div>

                      <div className="rounded-xl p-5 bg-gradient-to-br from-purple-50 via-white to-fuchsia-50 border border-gray-100 shadow-sm flex items-center justify-between">
                        <div>
                          <p className="text-2xl font-black text-gray-900">{tickets.length}</p>
                          <p className="text-xs text-gray-500 mt-1">Opened Tickets</p>
                        </div>
                        <div className="w-11 h-11 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-sm">
                          <MessageSquare size={20} />
                        </div>
                      </div>
                    </div>

                    {/* Recent Orders */}
                    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                      <div className="bg-[#262626] text-white px-4 py-2.5 flex items-center justify-between">
                        <h2 className="text-xs sm:text-sm font-bold">Recent orders</h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('orders')}
                          className="bg-white text-gray-900 text-xs font-semibold px-3 py-1 rounded-md hover:bg-gray-100 transition"
                        >
                          All orders
                        </button>
                      </div>
                      {orders.length === 0 ? (
                        <div className="py-6 text-center text-xs text-gray-500 bg-gray-50">
                          No Order Found
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-100">
                          {orders.slice(0, 4).map((o) => (
                            <div
                              key={o.id}
                              className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-gray-50"
                            >
                              <span className="font-bold text-gray-900">Order #{o.id}</span>
                              <span className="text-gray-500">
                                {new Date(o.createdAt).toLocaleDateString()}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-semibold">
                                {o.deliveryStatus || o.status}
                              </span>
                              <span className="font-bold text-primary-600">
                                ৳{Number(o.totalAmount).toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedOrder(o)}
                                className="text-primary-600 font-semibold hover:underline"
                              >
                                View
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Wishlist items */}
                    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                      <div className="bg-[#262626] text-white px-4 py-2.5 flex items-center justify-between">
                        <h2 className="text-xs sm:text-sm font-bold">Wishlist items</h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('wishlist')}
                          className="bg-white text-gray-900 text-xs font-semibold px-3 py-1 rounded-md hover:bg-gray-100 transition"
                        >
                          View more
                        </button>
                      </div>
                      {wishlistItems.length === 0 ? (
                        <div className="py-6 text-center text-xs text-gray-500 bg-gray-50">
                          No Product in Wishlist
                        </div>
                      ) : (
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          {wishlistItems.slice(0, 4).map((item) => (
                            <Link
                              key={item.id}
                              to={`/shop/retail/${item.slug}`}
                              className="flex items-center gap-3 p-2 rounded-lg border border-gray-100 hover:border-primary-300 transition"
                            >
                              <img
                                src={item.images?.[0]?.url || PRODUCT_IMAGE_PLACEHOLDER}
                                alt={item.name}
                                className="w-12 h-12 rounded-md object-cover bg-gray-100 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-gray-900 truncate">
                                  {item.name}
                                </p>
                                <p className="text-xs font-bold text-primary-600">
                                  ৳{Number(item.retailPrice || 0).toLocaleString()}
                                </p>
                              </div>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ── 2. MY ORDERS ── */}
                {activeTab === 'orders' && (
                  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                    <div className="bg-[#262626] text-white px-4 py-3 grid grid-cols-6 text-xs font-semibold">
                      <span>Order ID</span>
                      <span>Date &amp; Time</span>
                      <span>Status</span>
                      <span>Quantity</span>
                      <span>Amount</span>
                      <span className="text-right">Action</span>
                    </div>
                    {orders.length === 0 ? (
                      <div className="py-12 text-center text-xs text-gray-500">
                        No Orders Found
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-100">
                        {orders.map((o) => {
                          const totalQty = (o.items || []).reduce((s, i) => s + Number(i.quantity || 0), 0);
                          return (
                            <div
                              key={o.id}
                              className="px-4 py-3 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center text-xs hover:bg-gray-50"
                            >
                              <span className="font-bold text-gray-900">#{o.id}</span>
                              <span className="text-gray-500">
                                {new Date(o.createdAt).toLocaleString()}
                              </span>
                              <span>
                                <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-800 font-semibold">
                                  {o.deliveryStatus || o.status}
                                </span>
                              </span>
                              <span className="text-gray-700">{totalQty} items</span>
                              <span className="font-bold text-primary-600">
                                ৳{Number(o.totalAmount).toLocaleString()}
                              </span>
                              <span className="text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrder(o)}
                                  className="px-2.5 py-1 rounded bg-gray-900 text-white hover:bg-primary-600 font-semibold transition"
                                >
                                  Details
                                </button>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ── 3. WISHLIST'S ── */}
                {activeTab === 'wishlist' && (
                  <div className="space-y-4">
                    <div className="bg-white rounded-xl border border-gray-200 px-5 py-3.5 shadow-sm flex items-center justify-between">
                      <h2 className="text-sm font-bold text-gray-900">Wishlist&apos;s</h2>
                      {wishlistItems.length > 0 && (
                        <button
                          type="button"
                          onClick={clearWishlist}
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-700"
                        >
                          Clear all
                        </button>
                      )}
                    </div>
                    {wishlistItems.length === 0 ? (
                      <div className="py-16 text-center text-lg font-bold text-gray-800">
                        No Product in Wishlist
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                        {wishlistItems.map((item) => (
                          <div
                            key={item.id}
                            className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm flex flex-col"
                          >
                            <Link to={`/shop/retail/${item.slug}`} className="aspect-[3/4] bg-gray-50 block">
                              <img
                                src={item.images?.[0]?.url || PRODUCT_IMAGE_PLACEHOLDER}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            </Link>
                            <div className="p-3 flex-1 flex flex-col justify-between">
                              <Link
                                to={`/shop/retail/${item.slug}`}
                                className="text-xs font-semibold text-gray-900 line-clamp-1 hover:text-primary-600"
                              >
                                {item.name}
                              </Link>
                              <div className="flex items-center justify-between mt-2">
                                <span className="text-xs font-bold text-primary-600">
                                  ৳{Number(item.retailPrice || 0).toLocaleString()}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleWishlist(item.id)}
                                  className="text-[11px] text-red-600 hover:underline font-medium"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ── 4. PROMO / COUPON ── */}
                {activeTab === 'coupons' && (
                  <div className="space-y-4">
                    <div className="bg-white rounded-xl border border-gray-200 px-5 py-3.5 shadow-sm">
                      <h2 className="text-sm font-bold text-gray-900">Promo or Coupon</h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                        <div className="bg-gray-100 px-4 py-2.5 text-xs font-bold text-gray-800">
                          Available coupon
                        </div>
                        {availableCoupons.length === 0 ? (
                          <div className="p-6 text-center text-xs text-gray-500">
                            No Coupons Available
                          </div>
                        ) : (
                          <div className="divide-y divide-gray-100">
                            {availableCoupons.map((c) => (
                              <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                                <div>
                                  <p className="text-sm font-black text-primary-600 font-mono">
                                    {c.code}
                                  </p>
                                  <p className="text-xs text-gray-600 mt-0.5">
                                    {c.discountType === 'PERCENT'
                                      ? `${c.discountValue}% OFF`
                                      : `৳${c.discountValue} OFF`}
                                    {c.minOrderAmount > 0
                                      ? ` on orders over ৳${c.minOrderAmount.toLocaleString()}`
                                      : ''}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => copyCoupon(c.code)}
                                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold hover:bg-gray-50 inline-flex items-center gap-1"
                                >
                                  {copiedCode === c.code ? (
                                    <>
                                      <Check size={13} className="text-emerald-600" /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={13} /> Copy
                                    </>
                                  )}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                        <div className="bg-gray-100 px-4 py-2.5 text-xs font-bold text-gray-800">
                          Applied coupon
                        </div>
                        {appliedCoupons.length === 0 ? (
                          <div className="p-6 text-center text-xs text-gray-500">
                            No Coupons Applied
                          </div>
                        ) : (
                          <div className="divide-y divide-gray-100">
                            {appliedCoupons.map((a) => (
                              <div key={a.orderId} className="p-4 flex items-center justify-between text-xs">
                                <div>
                                  <p className="font-bold font-mono text-gray-900">{a.code}</p>
                                  <p className="text-gray-500">Order #{a.orderId}</p>
                                </div>
                                <span className="font-bold text-emerald-700">{a.discountLabel}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* ── 5. ADDRESS ── */}
                {activeTab === 'address' && (
                  <div className="space-y-4">
                    <div className="bg-white rounded-xl border border-gray-200 px-5 py-3.5 shadow-sm flex items-center justify-between">
                      <h2 className="text-sm font-bold text-gray-900">Address</h2>
                      <button
                        type="button"
                        onClick={() => setShowAddressForm((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-900"
                      >
                        {showAddressForm ? <X size={14} /> : <Plus size={14} />}
                        {showAddressForm ? 'CLOSE' : 'ADD NEW ADDRESS'}
                      </button>
                    </div>

                    {addrMsg && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
                        <CheckCircle2 size={14} /> {addrMsg}
                      </div>
                    )}
                    {addrErr && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                        <AlertCircle size={14} /> {addrErr}
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      <div className={showAddressForm ? 'lg:col-span-7 space-y-3' : 'lg:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-4'}>
                        {addresses.length === 0 ? (
                          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-xs text-gray-500 col-span-full">
                            No saved addresses yet. Click &ldquo;ADD NEW ADDRESS&rdquo; to save one.
                          </div>
                        ) : (
                          addresses.map((a) => (
                            <div
                              key={a.id}
                              className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm flex items-start justify-between gap-3"
                            >
                              <div className="text-xs space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-gray-900">{a.fullName}</span>
                                  {a.isDefault && (
                                    <span className="text-[10px] font-bold bg-primary-50 text-primary-700 px-2 py-0.5 rounded-full">
                                      Default
                                    </span>
                                  )}
                                </div>
                                <p className="text-gray-600">{a.street}</p>
                                <p className="text-gray-500">
                                  {a.city}, {a.division || a.state} {a.postalCode}
                                </p>
                                <p className="text-gray-500">{a.phone}</p>
                                {!a.isDefault && (
                                  <button
                                    type="button"
                                    onClick={() => handleSetDefaultAddress(a)}
                                    className="text-[11px] font-semibold text-primary-600 hover:underline pt-1"
                                  >
                                    Set as default
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteAddress(a.id)}
                                aria-label="Delete address"
                                className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          ))
                        )}
                      </div>

                      {showAddressForm && (
                        <form
                          onSubmit={handleAddAddress}
                          className="lg:col-span-5 bg-white rounded-xl border border-gray-200 p-5 shadow-lg space-y-3.5 text-xs"
                        >
                          <div>
                            <label className="font-semibold text-gray-700 block mb-1">Address type</label>
                            <select
                              value={addrForm.label}
                              onChange={(e) => setAddrForm((p) => ({ ...p, label: e.target.value }))}
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                            >
                              <option value="Home">Home</option>
                              <option value="Office">Office</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                          <div>
                            <label className="font-semibold text-gray-700 block mb-1">Address line</label>
                            <input
                              type="text"
                              value={addrForm.street}
                              onChange={(e) => setAddrForm((p) => ({ ...p, street: e.target.value }))}
                              placeholder="Address"
                              required
                              className="w-full border border-gray-300 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-gray-700 block mb-1">Select District</label>
                            <select
                              value={addrForm.district}
                              onChange={(e) => setAddrForm((p) => ({ ...p, district: e.target.value }))}
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white"
                            >
                              {BD_DISTRICTS.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="font-semibold text-gray-700 block mb-1">Thana / City</label>
                            <input
                              type="text"
                              value={addrForm.city}
                              onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                              placeholder="e.g. Dhanmondi"
                              required
                              className="w-full border border-gray-300 rounded-lg px-3 py-2"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-gray-700 block mb-1">Postal code</label>
                            <input
                              type="text"
                              value={addrForm.postalCode}
                              onChange={(e) => setAddrForm((p) => ({ ...p, postalCode: e.target.value }))}
                              placeholder="ex: 1200"
                              className="w-full border border-gray-300 rounded-lg px-3 py-2"
                            />
                          </div>
                          <button
                            type="submit"
                            className="w-full py-2.5 rounded-lg bg-[#262626] hover:bg-black text-white font-bold uppercase tracking-wide"
                          >
                            Save
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                )}

                {/* ── 6. PAYMENTS ── */}
                {activeTab === 'payments' && (
                  <div className="space-y-5">
                    <div className="bg-white rounded-xl border border-gray-200 px-5 py-3.5 shadow-sm">
                      <h2 className="text-sm font-bold text-gray-900">Payments</h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="rounded-xl p-5 bg-gradient-to-br from-blue-50 via-white to-indigo-50 border border-gray-100 shadow-sm text-center">
                        <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center mx-auto mb-2">
                          <Wallet size={18} />
                        </div>
                        <p className="text-lg font-black text-gray-900">
                          {thisMonthSpent.toLocaleString()} BDT
                        </p>
                        <p className="text-xs text-gray-500">This month spent</p>
                      </div>
                      <div className="rounded-xl p-5 bg-gradient-to-br from-emerald-50 via-white to-teal-50 border border-gray-100 shadow-sm text-center">
                        <div className="w-10 h-10 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto mb-2">
                          <Calendar size={18} />
                        </div>
                        <p className="text-lg font-black text-gray-900">
                          {lastSixMonthsSpent.toLocaleString()} BDT
                        </p>
                        <p className="text-xs text-gray-500">Last 6 month spent</p>
                      </div>
                      <div className="rounded-xl p-5 bg-gradient-to-br from-orange-50 via-white to-rose-50 border border-gray-100 shadow-sm text-center">
                        <div className="w-10 h-10 rounded-full bg-orange-500 text-white flex items-center justify-center mx-auto mb-2">
                          <CreditCard size={18} />
                        </div>
                        <p className="text-lg font-black text-gray-900">
                          {totalSpent.toLocaleString()} BDT
                        </p>
                        <p className="text-xs text-gray-500">Total spent</p>
                      </div>
                    </div>

                    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                      <div className="bg-[#262626] text-white px-4 py-2.5 grid grid-cols-5 text-xs font-semibold">
                        <span>Date &amp; time</span>
                        <span>Order / TXN id</span>
                        <span>Method</span>
                        <span>Amount</span>
                        <span className="text-right">Action</span>
                      </div>
                      {nonCancelledOrders.length === 0 ? (
                        <div className="py-8 text-center text-xs text-gray-500">
                          No Payment Record Found
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-100">
                          {nonCancelledOrders.map((o) => (
                            <div
                              key={o.id}
                              className="px-4 py-3 grid grid-cols-5 text-xs items-center hover:bg-gray-50"
                            >
                              <span className="text-gray-500">
                                {new Date(o.createdAt).toLocaleDateString()}
                              </span>
                              <span className="font-mono font-bold text-gray-900">CM-{o.id}</span>
                              <span className="text-gray-700">
                                {(o.paymentMethod || 'CASH_ON_DELIVERY').replace(/_/g, ' ')}
                              </span>
                              <span className="font-bold text-primary-600">
                                ৳{Number(o.totalAmount).toLocaleString()}
                              </span>
                              <span className="text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedOrder(o)}
                                  className="text-primary-600 font-semibold hover:underline"
                                >
                                  View
                                </button>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ── 7. PRODUCT REVIEWS ── */}
                {activeTab === 'reviews' && (
                  <div className="space-y-4">
                    <div className="bg-white rounded-xl border border-gray-200 px-5 py-3.5 shadow-sm">
                      <h2 className="text-sm font-bold text-gray-900">Product reviews</h2>
                    </div>
                    {reviews.length === 0 ? (
                      <div className="py-14 text-center text-lg font-bold text-gray-800">
                        No Review Found
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {reviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-gray-900">
                                {rev.product?.name || `Product #${rev.productId}`}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-semibold">
                                {rev.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  size={13}
                                  className={
                                    s <= rev.rating
                                      ? 'text-amber-400 fill-amber-400'
                                      : 'text-gray-300'
                                  }
                                />
                              ))}
                            </div>
                            <p className="text-gray-600">{rev.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ── 8. SUPPORT TICKETS ── */}
                {activeTab === 'tickets' && (
                  <div className="space-y-4">
                    <div className="bg-white rounded-xl border border-gray-200 px-5 py-3.5 shadow-sm flex items-center justify-between">
                      <h2 className="text-sm font-bold text-gray-900">
                        {showCreateTicket ? 'Create ticket' : 'Support tickets'}
                      </h2>
                      <button
                        type="button"
                        onClick={() => setShowCreateTicket((v) => !v)}
                        className="px-3.5 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-semibold text-gray-800"
                      >
                        {showCreateTicket ? '← Back to tickets' : '+ Create ticket'}
                      </button>
                    </div>

                    {ticketMsg && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
                        {ticketMsg}
                      </div>
                    )}
                    {ticketErr && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                        {ticketErr}
                      </div>
                    )}

                    {showCreateTicket ? (
                      <form
                        onSubmit={handleCreateTicket}
                        className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4 text-xs"
                      >
                        <div>
                          <label className="font-semibold text-gray-700 block mb-1">Ticket title</label>
                          <input
                            type="text"
                            value={ticketForm.subject}
                            onChange={(e) => setTicketForm((p) => ({ ...p, subject: e.target.value }))}
                            placeholder="Ticket title here"
                            required
                            className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-gray-700 block mb-1">Select topic</label>
                          <select
                            value={ticketForm.category}
                            onChange={(e) => setTicketForm((p) => ({ ...p, category: e.target.value }))}
                            className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 bg-white"
                          >
                            <option value="Order Issue">Order Issue</option>
                            <option value="Delivery & Shipping">Delivery &amp; Shipping</option>
                            <option value="Return / Exchange">Return / Exchange</option>
                            <option value="Wholesale Inquiry">Wholesale Inquiry</option>
                            <option value="Account Support">Account Support</option>
                          </select>
                        </div>
                        <div>
                          <label className="font-semibold text-gray-700 block mb-1">
                            Ticket description
                          </label>
                          <textarea
                            rows={4}
                            value={ticketForm.message}
                            onChange={(e) => setTicketForm((p) => ({ ...p, message: e.target.value }))}
                            placeholder="Describe your issues.."
                            required
                            className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 resize-y"
                          />
                        </div>
                        <button
                          type="submit"
                          className="px-5 py-2.5 rounded-lg bg-[#262626] hover:bg-black text-white font-bold uppercase tracking-wide inline-flex items-center gap-1.5"
                        >
                          <Plus size={14} /> Create Ticket
                        </button>
                      </form>
                    ) : tickets.length === 0 ? (
                      <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-xs text-gray-500">
                        No support tickets submitted yet.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {tickets.map((t) => (
                          <div
                            key={t.id}
                            className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-gray-900">
                                #{t.id} · {t.subject}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-800 font-semibold">
                                {t.status}
                              </span>
                            </div>
                            <p className="text-gray-600">{t.message}</p>
                            {t.adminReply && (
                              <div className="mt-2 p-2.5 rounded-lg bg-blue-50 border border-blue-100 text-blue-900">
                                <span className="font-bold">Admin Reply: </span>
                                {t.adminReply}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ── 9. MANAGE PROFILE ── */}
                {activeTab === 'profile' && (
                  <div className="space-y-4">
                    <div className="bg-white rounded-xl border border-gray-200 px-5 py-3.5 shadow-sm">
                      <h2 className="text-sm font-bold text-gray-900">Manage profile</h2>
                    </div>

                    <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-sm max-w-lg mx-auto space-y-5 text-xs">
                      {profMsg && (
                        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium">
                          {profMsg}
                        </div>
                      )}
                      {profErr && (
                        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 font-medium">
                          {profErr}
                        </div>
                      )}

                      <form onSubmit={handleSaveProfile} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                          <div>
                            <label className="font-semibold text-gray-700 block mb-1">Full Name</label>
                            <input
                              type="text"
                              value={profileForm.name}
                              onChange={(e) =>
                                setProfileForm((p) => ({ ...p, name: e.target.value }))
                              }
                              required
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-gray-700 block mb-1">
                              Upload New Photo
                            </label>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              onChange={handleAvatarUpload}
                              disabled={avatarUploading}
                              className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-xs file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:bg-gray-100 file:text-gray-700"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={profSaving}
                          className="w-full py-2.5 rounded-lg bg-[#262626] hover:bg-black text-white font-semibold transition disabled:opacity-50"
                        >
                          {profSaving ? 'Saving...' : 'Save Changes'}
                        </button>

                        <div className="pt-2 border-t border-gray-100 space-y-3">
                          <div>
                            <label className="font-semibold text-gray-700 block mb-1">
                              Phone Number
                            </label>
                            <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                              <input
                                type="tel"
                                value={profileForm.phone}
                                onChange={(e) =>
                                  setProfileForm((p) => ({ ...p, phone: e.target.value }))
                                }
                                readOnly={!editingPhone}
                                placeholder="01XXXXXXXXX"
                                className={`flex-1 px-3 py-2 text-sm focus:outline-none ${
                                  editingPhone ? 'bg-white' : 'bg-gray-50 text-gray-600'
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => setEditingPhone((v) => !v)}
                                className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-[11px] font-bold text-gray-800 border-l border-gray-300"
                              >
                                {editingPhone ? 'DONE' : 'CHANGE NUMBER'}
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="font-semibold text-gray-700 block mb-1">
                              Email Address
                            </label>
                            <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
                              <input
                                type="email"
                                value={profileForm.email}
                                onChange={(e) =>
                                  setProfileForm((p) => ({ ...p, email: e.target.value }))
                                }
                                readOnly={!editingEmail}
                                className={`flex-1 px-3 py-2 text-sm focus:outline-none ${
                                  editingEmail ? 'bg-white' : 'bg-gray-50 text-gray-600'
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => setEditingEmail((v) => !v)}
                                className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-[11px] font-bold text-gray-800 border-l border-gray-300"
                              >
                                {editingEmail ? 'DONE' : 'CHANGE EMAIL'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* ── 10. CHANGE PASSWORD ── */}
                {activeTab === 'password' && (
                  <div className="space-y-4">
                    <div className="bg-white rounded-xl border border-gray-200 px-5 py-3.5 shadow-sm">
                      <h2 className="text-sm font-bold text-gray-900">Change password</h2>
                    </div>

                    <form
                      onSubmit={handleChangePassword}
                      className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-sm max-w-md mx-auto space-y-4 text-xs"
                    >
                      {pwMsg && (
                        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium">
                          {pwMsg}
                        </div>
                      )}
                      {pwErr && (
                        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 font-medium">
                          {pwErr}
                        </div>
                      )}

                      {[
                        ['currentPassword', 'Current password', 'current'],
                        ['newPassword', 'Set a new password', 'next'],
                        ['confirmPassword', 'Confirm password', 'confirm'],
                      ].map(([field, label, visKey]) => (
                        <div key={field}>
                          <label className="font-semibold text-gray-700 block mb-1">{label}</label>
                          <div className="relative">
                            <input
                              type={showPw[visKey] ? 'text' : 'password'}
                              value={pwForm[field]}
                              onChange={(e) =>
                                setPwForm((p) => ({ ...p, [field]: e.target.value }))
                              }
                              required
                              className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 pr-10 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setShowPw((p) => ({ ...p, [visKey]: !p[visKey] }))
                              }
                              aria-label="Toggle password visibility"
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                            >
                              {showPw[visKey] ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                          </div>
                        </div>
                      ))}

                      <button
                        type="submit"
                        disabled={pwSaving}
                        className="w-full py-2.5 rounded-lg bg-[#262626] hover:bg-black text-white font-semibold transition disabled:opacity-50"
                      >
                        {pwSaving ? 'Updating...' : 'Update Password'}
                      </button>
                    </form>
                  </div>
                )}

                {/* ── 11. DELETE MY ACCOUNT ── */}
                {activeTab === 'delete' && (
                  <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
                    <h2 className="text-base font-bold text-gray-900">Delete Your Account</h2>
                    <div className="rounded-lg border border-red-300 bg-red-50/70 p-4 text-xs text-red-600 space-y-1.5">
                      <p className="font-bold">Warning!</p>
                      <p>
                        Deleting your account is permanent and cannot be undone. All your personal
                        information, reviews, and saved addresses will be permanently removed.
                      </p>
                    </div>

                    {deleteErr && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                        {deleteErr}
                      </div>
                    )}

                    <form onSubmit={handleDeleteAccount} className="space-y-4 text-xs">
                      <label className="flex items-center gap-2 text-gray-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={deleteUnderstood}
                          onChange={(e) => setDeleteUnderstood(e.target.checked)}
                          className="rounded text-red-600"
                        />
                        <span>I understand that this action cannot be undone</span>
                      </label>

                      <div className="max-w-xs">
                        <label className="font-semibold text-gray-700 block mb-1">
                          Confirm with your password
                        </label>
                        <input
                          type="password"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          placeholder="Enter current password"
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <button
                          type="button"
                          onClick={() => setActiveTab('dashboard')}
                          className="px-5 py-2 rounded-md bg-[#0B1F22] text-white font-bold uppercase tracking-wide"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={deletingAccount}
                          className="px-5 py-2 rounded-md border border-gray-300 hover:bg-red-600 hover:text-white hover:border-red-600 text-gray-700 font-bold uppercase tracking-wide transition disabled:opacity-50"
                        >
                          {deletingAccount ? 'Deleting...' : 'Delete My Account'}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Order Details & Tracking Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900">
                Order #{selectedOrder.id} Details
              </h3>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-gray-500 hover:text-gray-900"
              >
                <X size={18} />
              </button>
            </div>
            <div className="text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-500">Order Status:</span>
                <span className="font-bold text-gray-900">{selectedOrder.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Delivery Status:</span>
                <span className="font-bold text-primary-600 inline-flex items-center gap-1">
                  <Truck size={13} /> {selectedOrder.deliveryStatus}
                </span>
              </div>
              {selectedOrder.trackingNumber && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Tracking Number:</span>
                  <span className="font-mono font-bold">
                    {selectedOrder.trackingNumber}
                    {selectedOrder.deliveryPartner ? ` (${selectedOrder.deliveryPartner})` : ''}
                  </span>
                </div>
              )}
              {selectedOrder.shipments?.find((s) => s.isActive)?.trackingUrl && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Courier Tracking:</span>
                  <a
                    href={selectedOrder.shipments.find((s) => s.isActive).trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-primary-600 hover:underline"
                  >
                    Open Tracking Link →
                  </a>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-500">Total Amount:</span>
                <span className="font-black text-gray-900">
                  ৳{Number(selectedOrder.totalAmount).toLocaleString()}
                </span>
              </div>
            </div>
            <div className="border-t border-gray-100 pt-3 space-y-2">
              <p className="text-xs font-bold text-gray-700">Ordered Items</p>
              {(selectedOrder.items || []).map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between text-xs bg-gray-50 p-2.5 rounded-lg"
                >
                  <div>
                    <p className="font-semibold text-gray-900">{item.productName}</p>
                    <p className="text-gray-500">
                      {item.variantSize} / {item.variantColor} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-bold text-gray-900">
                    ৳{Number(item.subtotal).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
            <div className="pt-2 flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setSelectedOrder(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Portal mobile fixed Account Menu button & drawer directly to body so ancestor transforms never break fixed positioning */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            <button
              type="button"
              onClick={() => setMobileAccountMenuOpen(true)}
              aria-label="Open account menu"
              aria-expanded={mobileAccountMenuOpen}
              className="lg:hidden fixed right-0 top-[42%] -translate-y-1/2 z-40 bg-[#262626] hover:bg-black text-white rounded-l-xl shadow-lg p-3 transition-transform active:scale-95"
            >
              <UserRound size={20} strokeWidth={1.9} />
            </button>

            <MobileAccountMenu
              isOpen={mobileAccountMenuOpen}
              onClose={() => setMobileAccountMenuOpen(false)}
              user={user}
              isWholesale={isWholesale}
              tabs={SIDEBAR_TABS}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
              onLogout={() => {
                logout();
                navigate('/');
              }}
            />
          </>,
          document.body
        )}
    </div>
  );
}
