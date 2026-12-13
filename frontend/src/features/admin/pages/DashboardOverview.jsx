// frontend/src/features/admin/pages/DashboardOverview.jsx
// Complete admin dashboard overview with real database stats, sales chart, recent orders, and quick actions.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  ShoppingBag,
  Clock,
  Package,
  Users,
  Building2,
  FileCheck,
  AlertTriangle,
  TrendingUp,
  RotateCcw,
  Plus,
} from 'lucide-react';
import { getDashboardStats } from '../services/adminService.js';
import StatCard from '../components/StatCard.jsx';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Loader from '../../../components/common/Loader.jsx';
import { formatPrice } from '../../../utils/formatters.js';

export default function DashboardOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchStats = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await getDashboardStats();
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch dashboard statistics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="py-24">
        <Loader size="lg" message="Aggregating platform sales and metrics..." />
      </div>
    );
  }

  const metrics = data?.metrics || {};

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-gray-900 to-indigo-950 text-white p-6 sm:p-8 rounded-3xl shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-purple-300 bg-purple-900/60 px-3 py-1 rounded-full inline-block mb-3 border border-purple-500/30">
            ClothMart Commerce Platform · Bangladesh
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Administrative Control Center
          </h1>
          <p className="text-gray-300 text-xs sm:text-sm mt-1 max-w-xl leading-relaxed">
            Real-time multi-channel overview covering retail storefront volume, B2B wholesale lot orders, inventory thresholds, and merchant approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link to="/shop/retail">
            <Button
              variant="secondary"
              size="sm"
              className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs py-2 gap-1.5 font-semibold"
            >
              <ShoppingBag size={14} /> Visit Retail Storefront
            </Button>
          </Link>

          <Link to="/shop/wholesale">
            <Button
              variant="secondary"
              size="sm"
              className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs py-2 gap-1.5 font-semibold"
            >
              <Building2 size={14} /> Visit Wholesale Portal
            </Button>
          </Link>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchStats(true)}
            disabled={refreshing}
            className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs py-2 gap-1.5"
          >
            <RotateCcw size={14} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? 'Syncing...' : 'Sync Database'}
          </Button>

          <Link to="/admin/products">
            <Button variant="primary" size="sm" className="bg-purple-600 hover:bg-purple-500 text-xs py-2 gap-1.5 font-bold shadow-md">
              <Plus size={14} /> Add Product
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <StatCard
          title="Total Gross Revenue"
          value={formatPrice(metrics.totalSales || 0)}
          icon={<DollarSign size={20} />}
          color="emerald"
          trend="+18.4% this mo"
          subtitle="Combined retail & wholesale sales"
        />

        <StatCard
          title="Total Orders"
          value={metrics.totalOrders || 0}
          icon={<ShoppingBag size={20} />}
          color="purple"
          subtitle={`${metrics.pendingOrders || 0} orders awaiting fulfillment`}
        />

        <StatCard
          title="Retail Customers"
          value={metrics.totalRetailCustomers || 0}
          icon={<Users size={20} />}
          color="blue"
          subtitle="Active registered shoppers"
        />

        <StatCard
          title="Wholesale Merchants"
          value={metrics.totalWholesaleCustomers || 0}
          icon={<Building2 size={20} />}
          color="amber"
          subtitle={`${metrics.pendingWholesaleApplications || 0} pending merchant review`}
        />
      </div>

      {/* Secondary Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card p-4 bg-white border border-gray-100 rounded-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <Package size={14} /> Total Products
          </div>
          <div className="text-xl font-black text-gray-900 mt-1">
            {metrics.totalProducts || 0}
          </div>
          <span className="text-[11px] text-gray-400">
            {metrics.activeProducts || 0} published online
          </span>
        </div>

        <div className="card p-4 bg-white border border-gray-100 rounded-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <Clock size={14} /> Pending Orders
          </div>
          <div className="text-xl font-black text-amber-700 mt-1">
            {metrics.pendingOrders || 0}
          </div>
          <span className="text-[11px] text-amber-600 font-medium">Needs processing</span>
        </div>

        <div className="card p-4 bg-white border border-gray-100 rounded-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <FileCheck size={14} /> Pending Applications
          </div>
          <div className="text-xl font-black text-purple-700 mt-1">
            {metrics.pendingWholesaleApplications || 0}
          </div>
          <Link to="/admin/wholesale-applications" className="text-[11px] text-purple-600 hover:underline font-medium">
            Review B2B requests →
          </Link>
        </div>

        <div className="card p-4 bg-white border border-gray-100 rounded-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <AlertTriangle size={14} className="text-red-500" /> Low Stock Alerts
          </div>
          <div className="text-xl font-black text-red-700 mt-1">
            {metrics.lowStockProducts || 0}
          </div>
          <Link to="/admin/inventory" className="text-[11px] text-red-600 hover:underline font-medium">
            Check inventory levels →
          </Link>
        </div>
      </div>

      {/* Sales Overview Chart (Visual CSS Bar Graph) */}
      <div className="card p-6 bg-white border border-gray-100 rounded-3xl shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
              <TrendingUp size={20} className="text-purple-600" /> Multi-Channel Sales Performance
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Monthly revenue distribution comparing Everyday Retail vs Bulk B2B Wholesale (in BDT).
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-purple-600" /> Retail Sales
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-indigo-400" /> Wholesale B2B
            </div>
          </div>
        </div>

        {/* CSS Bar Chart */}
        <div className="h-48 flex items-end gap-3 sm:gap-6 pt-4 pb-2 border-b border-gray-100">
          {(data?.salesOverview || []).map((bar) => {
            const maxVal = 500000;
            const retailHeight = Math.min(100, (bar.retail / maxVal) * 100);
            const wholesaleHeight = Math.min(100, (bar.wholesale / maxVal) * 100);

            return (
              <div key={bar.month} className="flex-1 flex flex-col items-center h-full justify-end group">
                <div className="w-full max-w-[40px] flex items-end justify-center gap-1 h-full">
                  <div
                    style={{ height: `${retailHeight}%` }}
                    className="w-1/2 bg-purple-600 rounded-t-md transition-all group-hover:bg-purple-700"
                    title={`Retail: ৳${bar.retail.toLocaleString()}`}
                  />
                  <div
                    style={{ height: `${wholesaleHeight}%` }}
                    className="w-1/2 bg-indigo-400 rounded-t-md transition-all group-hover:bg-indigo-500"
                    title={`Wholesale: ৳${bar.wholesale.toLocaleString()}`}
                  />
                </div>
                <span className="text-[11px] font-bold text-gray-500 mt-2">{bar.month}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Two Column Layout: Recent Orders & Recent Wholesale Applicants */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders (2 cols) */}
        <div className="lg:col-span-2 card p-6 bg-white border border-gray-100 rounded-3xl shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-black text-gray-900">Recent Customer Orders</h3>
            <Link to="/admin/orders" className="text-xs font-bold text-purple-600 hover:underline">
              View All Orders →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-100 text-gray-400 uppercase font-bold tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Order ID</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(data?.recentOrders || []).map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-3 font-bold text-gray-900">#{ord.id}</td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-gray-800">{ord.customerName}</div>
                      <div className="text-[10px] text-gray-400">{ord.customerEmail}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        ord.orderType === 'WHOLESALE' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {ord.orderType}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-black text-gray-900">
                      {formatPrice(ord.totalAmount)}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          ord.status === 'DELIVERED'
                            ? 'delivered'
                            : ord.status === 'CANCELLED'
                            ? 'cancelled'
                            : ord.status === 'PENDING'
                            ? 'pending'
                            : 'processing'
                        }
                        label={ord.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Wholesale Applications (1 col) */}
        <div className="card p-6 bg-white border border-gray-100 rounded-3xl shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-black text-gray-900">B2B Applicants</h3>
              <Link to="/admin/wholesale-applications" className="text-xs font-bold text-purple-600 hover:underline">
                Review →
              </Link>
            </div>

            <div className="space-y-3">
              {(data?.recentWholesaleApplications || []).map((app) => (
                <div key={app.id} className="p-3 bg-gray-50/80 rounded-2xl flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">{app.businessName}</h4>
                    <p className="text-[11px] text-gray-500">{app.contactPerson}</p>
                    <span className="text-[10px] text-gray-400">{new Date(app.createdAt).toLocaleDateString()}</span>
                  </div>
                  <Badge variant="pending" label={app.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 mt-4">
            <Link to="/admin/wholesale-applications">
              <Button variant="secondary" fullWidth size="sm" className="text-xs font-bold gap-1.5">
                <FileCheck size={14} /> Open Approval Desk
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
