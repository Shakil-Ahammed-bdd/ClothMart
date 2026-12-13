// frontend/src/features/wholesale/pages/WholesaleDashboard.jsx
// Dedicated Wholesale Customer Home & Account Portal.
// Displays account status, business profile, recent wholesale orders, and quick shopping links.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Building2,
  ShoppingCart,
  CheckCircle2,
  ArrowRight,
  FileCheck2,
  Mail,
  Phone,
  MapPin,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useCart } from '../../../context/CartContext.jsx';
import { getMyApplication } from '../services/wholesaleService.js';
import { getMyOrders } from '../../../services/orderService.js';
import { formatPrice } from '../../../utils/formatters.js';
import Button from '../../../components/common/Button.jsx';
import Loader from '../../../components/common/Loader.jsx';

export default function WholesaleDashboard() {
  const { user, logout } = useAuth();
  const { wholesaleTotalItems, wholesaleTotalAmount } = useCart();

  const [application, setApplication] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadAccountData() {
      try {
        const [appRes, ordRes] = await Promise.allSettled([
          getMyApplication(),
          getMyOrders({ orderType: 'WHOLESALE', limit: 5 }),
        ]);
        if (!active) return;
        if (appRes.status === 'fulfilled') setApplication(appRes.value.data || null);
        if (ordRes.status === 'fulfilled') setRecentOrders(ordRes.value.data?.orders || []);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAccountData();
    return () => { active = false; };
  }, []);

  return (
    <div className="bg-gray-50 min-h-[calc(100vh-4rem)] py-10">
      <div className="container-page max-w-5xl space-y-6">
        {/* Header Card */}
        <div className="card p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-gray-100 gap-4 mb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full mb-2">
                <CheckCircle2 size={13} /> Verified Wholesale Partner
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                Wholesale Customer Portal
              </h1>
              <p className="text-gray-500 text-sm mt-0.5">
                Welcome back, <span className="font-semibold text-gray-800">{user?.name}</span> ({user?.email})
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <Link to="/shop/wholesale">
                <Button variant="primary" size="sm" className="gap-1.5 font-bold">
                  <Building2 size={15} /> Browse Wholesale Shop
                </Button>
              </Link>
              <Button variant="danger" size="sm" onClick={logout}>
                Sign Out
              </Button>
            </div>
          </div>

          {/* Quick Action Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              to="/shop/wholesale"
              className="p-5 bg-primary-50/60 border border-primary-200 rounded-2xl hover:border-primary-500 hover:shadow-md transition"
            >
              <Building2 size={24} className="text-primary-600 mb-2" />
              <div className="font-bold text-gray-900 text-sm">Wholesale Catalogue</div>
              <p className="text-xs text-gray-600 mt-1">Shop commercial lots with MOQ pricing</p>
            </Link>

            <Link
              to="/cart"
              className="p-5 bg-white border border-gray-200 rounded-2xl hover:border-indigo-500 hover:shadow-md transition"
            >
              <ShoppingCart size={24} className="text-indigo-600 mb-2" />
              <div className="font-bold text-gray-900 text-sm">
                Bulk Cart ({wholesaleTotalItems} pcs)
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {wholesaleTotalItems > 0 ? `Subtotal: ${formatPrice(wholesaleTotalAmount)}` : 'Manage bulk items & checkout'}
              </p>
            </Link>

            <Link
              to="/orders"
              className="p-5 bg-white border border-gray-200 rounded-2xl hover:border-indigo-500 hover:shadow-md transition"
            >
              <Package size={24} className="text-indigo-600 mb-2" />
              <div className="font-bold text-gray-900 text-sm">My Wholesale Orders</div>
              <p className="text-xs text-gray-500 mt-1">Track bulk shipments & order history</p>
            </Link>

            <Link
              to="/wholesale/application-status"
              className="p-5 bg-white border border-gray-200 rounded-2xl hover:border-indigo-500 hover:shadow-md transition"
            >
              <FileCheck2 size={24} className="text-emerald-600 mb-2" />
              <div className="font-bold text-gray-900 text-sm">Application &amp; Status</div>
              <p className="text-xs text-gray-500 mt-1">View verified merchant approval record</p>
            </Link>
          </div>
        </div>

        {/* Account Business Details + Recent Wholesale Orders */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Business Account Info */}
          <div className="card p-6 lg:col-span-1">
            <h2 className="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Building2 size={18} className="text-primary-600" />
              Merchant Profile
            </h2>
            {loading ? (
              <Loader size="sm" message="Loading profile..." />
            ) : (
              <div className="space-y-3 text-xs text-gray-600">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 font-semibold">
                  Account Role: {user?.role} · Approved
                </div>
                {application ? (
                  <>
                    <div>
                      <span className="text-gray-400 block">Business Name</span>
                      <span className="font-bold text-gray-900 text-sm">{application.businessName}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">Business Type</span>
                      <span className="font-semibold text-gray-800">{application.businessType}</span>
                    </div>
                    <p className="flex items-center gap-1.5">
                      <Mail size={13} className="text-gray-400" />
                      {application.businessEmail || user?.email}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <Phone size={13} className="text-gray-400" />
                      {application.phone || user?.phone || 'N/A'}
                    </p>
                    <p className="flex items-start gap-1.5">
                      <MapPin size={13} className="text-gray-400 mt-0.5 shrink-0" />
                      <span>{application.businessAddress}</span>
                    </p>
                  </>
                ) : (
                  <p className="text-gray-500">
                    Your account has active wholesale privileges. Browse the wholesale catalogue to start bulk ordering.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Recent Wholesale Orders */}
          <div className="card p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <Package size={18} className="text-indigo-600" />
                Recent Wholesale Orders
              </h2>
              <Link to="/orders" className="text-xs font-bold text-primary-600 hover:underline flex items-center gap-1">
                View All Orders <ArrowRight size={13} />
              </Link>
            </div>

            {loading ? (
              <Loader size="sm" message="Loading orders..." />
            ) : recentOrders.length === 0 ? (
              <div className="text-center py-8 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                <p className="text-sm font-semibold text-gray-700 mb-1">No wholesale orders yet</p>
                <p className="text-xs text-gray-500 mb-4">
                  Explore factory-direct wholesale lots with MOQ pricing to place your first bulk order.
                </p>
                <Link to="/shop/wholesale">
                  <Button variant="primary" size="sm">Start Bulk Shopping</Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {recentOrders.map((order) => (
                  <div key={order.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <span className="font-bold text-gray-900">Order #{order.id}</span>
                      <span className="text-gray-400 ml-2">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                      <p className="text-gray-500 mt-0.5">
                        {order.items?.length || 1} line item(s) · {order.paymentMethod}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-black text-gray-900 block">
                        {formatPrice(order.totalAmount)}
                      </span>
                      <span className="badge badge-blue text-[10px] font-bold mt-0.5">
                        {order.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
