// frontend/src/features/admin/pages/AnalyticsPage.jsx
// Complete Admin Analytics & Reports Dashboard with Asia/Dhaka GMT+6 reporting, channel comparison, and CSV export.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Users,
  Building2,
  Download,
  Layers,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { getAnalyticsOverview, downloadReportCSV } from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Loader from '../../../components/common/Loader.jsx';

export default function AnalyticsPage() {
  const { isSuperAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Date Range Filters
  const [range, setRange] = useState('last30days');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [exportingType, setExportingType] = useState(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getAnalyticsOverview({
        range,
        startDate: range === 'custom' ? customStart : undefined,
        endDate: range === 'custom' ? customEnd : undefined,
      });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load platform analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [range]);

  const handleApplyCustomDate = (e) => {
    e.preventDefault();
    if (!customStart || !customEnd) {
      alert('Please select both start and end dates');
      return;
    }
    fetchAnalytics();
  };

  const handleExportCSV = async (reportType) => {
    setExportingType(reportType);
    try {
      await downloadReportCSV(reportType, {
        range,
        startDate: range === 'custom' ? customStart : undefined,
        endDate: range === 'custom' ? customEnd : undefined,
      });
    } catch (err) {
      alert('Failed to download CSV report: ' + (err.message || 'Unknown error'));
    } finally {
      setExportingType(null);
    }
  };

  const summary = data?.summary || {};
  const comparison = data?.comparison || { retail: {}, wholesale: {} };
  const statusBreakdown = data?.statusBreakdown || {};

  return (
    <div className="space-y-6">
      {/* Header & Date Range Filter */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full mb-1">
            <BarChart3 size={13} /> Business Intelligence &amp; Reports
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-black text-gray-900 tracking-tight">Platform Analytics</h1>
            {isSuperAdmin && (
              <Link
                to="/admin/business-finance"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-amber-500 hover:from-pink-500 hover:to-amber-400 text-white text-xs font-bold shadow-sm hover:shadow-md transition-all"
              >
                <Wallet size={14} /> Business &amp; Finance
              </Link>
            )}
          </div>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Reporting Timezone: <strong>Asia/Dhaka (GMT+6)</strong>. Cancelled orders are strictly excluded from net revenue.
          </p>
        </div>

        {/* Date Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'today', label: 'Today' },
            { id: 'last7days', label: '7 Days' },
            { id: 'last30days', label: '30 Days' },
            { id: 'thisMonth', label: 'This Month' },
            { id: 'lastMonth', label: 'Last Month' },
            { id: 'thisYear', label: 'This Year' },
            { id: 'custom', label: 'Custom' },
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => setRange(btn.id)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                range === btn.id
                  ? 'bg-purple-700 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {btn.label}
            </button>
          ))}

          <Button
            variant="secondary"
            size="sm"
            onClick={fetchAnalytics}
            className="p-1.5 text-xs ml-1"
            title="Refresh Analytics"
          >
            <RotateCcw size={14} className={loading ? 'animate-spin' : ''} />
          </Button>
        </div>
      </div>

      {/* Custom Date Form (if custom range selected) */}
      {range === 'custom' && (
        <form
          onSubmit={handleApplyCustomDate}
          className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-wrap items-center gap-4 text-xs font-semibold"
        >
          <div className="flex items-center gap-2">
            <span>From:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs outline-none"
              required
            />
          </div>
          <div className="flex items-center gap-2">
            <span>To:</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs outline-none"
              required
            />
          </div>
          <Button type="submit" variant="primary" size="sm" className="font-bold">
            Apply Date Range
          </Button>
        </form>
      )}

      {loading ? (
        <div className="py-24">
          <Loader message="Aggregating performance metrics & analytics..." />
        </div>
      ) : error ? (
        <div className="p-6 bg-red-50 text-red-700 rounded-2xl text-sm">{error}</div>
      ) : (
        <>
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-5 bg-white border border-gray-100 rounded-2xl shadow-sm">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Net Platform Revenue</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <DollarSign size={16} />
                </div>
              </div>
              <div className="text-2xl font-black text-gray-900 mt-2">
                ৳{(summary.totalRevenue || 0).toLocaleString()}
              </div>
              <p className="text-[11px] text-gray-400 mt-1">
                Excludes {summary.cancelledOrdersCount || 0} cancelled orders
              </p>
            </div>

            <div className="card p-5 bg-white border border-gray-100 rounded-2xl shadow-sm">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Orders Placed</span>
                <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                  <ShoppingBag size={16} />
                </div>
              </div>
              <div className="text-2xl font-black text-purple-700 mt-2">
                {summary.totalOrders || 0} Orders
              </div>
              <p className="text-[11px] text-gray-400 mt-1">
                {summary.retailOrdersCount || 0} Retail · {summary.wholesaleOrdersCount || 0} Wholesale
              </p>
            </div>

            <div className="card p-5 bg-white border border-gray-100 rounded-2xl shadow-sm">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Average Order Value (AOV)</span>
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <TrendingUp size={16} />
                </div>
              </div>
              <div className="text-2xl font-black text-blue-700 mt-2">
                ৳{(summary.averageOrderValue || 0).toLocaleString()}
              </div>
              <p className="text-[11px] text-gray-400 mt-1">
                Across {summary.totalUnitsSold || 0} total units sold
              </p>
            </div>

            <div className="card p-5 bg-white border border-gray-100 rounded-2xl shadow-sm">
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Registered Accounts</span>
                <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Users size={16} />
                </div>
              </div>
              <div className="text-2xl font-black text-indigo-800 mt-2">
                {summary.totalCustomers || 0} Retail
              </div>
              <p className="text-[11px] text-gray-400 mt-1">
                + {summary.wholesaleCustomers || 0} Verified Wholesale Merchants
              </p>
            </div>
          </div>

          {/* Channel Comparison Section: Retail vs Wholesale */}
          <div className="card p-6 bg-white border border-gray-100 rounded-2xl shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="font-black text-base text-gray-900">
                  Channel Performance: Retail Storefront vs Wholesale Bulk
                </h3>
                <p className="text-xs text-gray-400">
                  Direct comparison of B2C customer purchases vs B2B lot commercial orders.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Retail Card */}
              <div className="p-5 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-black text-emerald-900 text-sm flex items-center gap-1.5">
                    <ShoppingBag size={16} /> Retail Clothing (B2C)
                  </span>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                    {comparison.retail?.orders || 0} Orders
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">Revenue</span>
                    <div className="font-black text-gray-900 text-sm mt-0.5">
                      ৳{(comparison.retail?.revenue || 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">AOV</span>
                    <div className="font-bold text-gray-900 text-sm mt-0.5">
                      ৳{(comparison.retail?.aov || 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">Units Sold</span>
                    <div className="font-bold text-gray-900 text-sm mt-0.5">
                      {comparison.retail?.units || 0} pcs
                    </div>
                  </div>
                </div>
              </div>

              {/* Wholesale Card */}
              <div className="p-5 bg-indigo-50/50 rounded-xl border border-indigo-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-black text-indigo-900 text-sm flex items-center gap-1.5">
                    <Building2 size={16} /> Wholesale Bulk (B2B)
                  </span>
                  <span className="text-xs font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded">
                    {comparison.wholesale?.orders || 0} Orders
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">Revenue</span>
                    <div className="font-black text-gray-900 text-sm mt-0.5">
                      ৳{(comparison.wholesale?.revenue || 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">AOV</span>
                    <div className="font-bold text-gray-900 text-sm mt-0.5">
                      ৳{(comparison.wholesale?.aov || 0).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500 text-[10px] uppercase font-bold">Units Sold</span>
                    <div className="font-bold text-gray-900 text-sm mt-0.5">
                      {comparison.wholesale?.units || 0} pcs
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Order Status Breakdown Bar */}
          <div className="card p-6 bg-white border border-gray-100 rounded-2xl shadow-sm space-y-4">
            <h3 className="font-black text-base text-gray-900">Order Fulfillment Status Distribution</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center text-xs">
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-100">
                <span className="text-amber-800 font-bold block">Pending</span>
                <span className="text-xl font-black text-amber-900 mt-1 block">
                  {statusBreakdown.PENDING || 0}
                </span>
              </div>
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-100">
                <span className="text-blue-800 font-bold block">Confirmed</span>
                <span className="text-xl font-black text-blue-900 mt-1 block">
                  {statusBreakdown.CONFIRMED || 0}
                </span>
              </div>
              <div className="p-3 bg-purple-50 rounded-xl border border-purple-100">
                <span className="text-purple-800 font-bold block">Processing</span>
                <span className="text-xl font-black text-purple-900 mt-1 block">
                  {statusBreakdown.PROCESSING || 0}
                </span>
              </div>
              <div className="p-3 bg-cyan-50 rounded-xl border border-cyan-100">
                <span className="text-cyan-800 font-bold block">Shipped</span>
                <span className="text-xl font-black text-cyan-900 mt-1 block">
                  {statusBreakdown.SHIPPED || 0}
                </span>
              </div>
              <div className="p-3 bg-green-50 rounded-xl border border-green-100">
                <span className="text-green-800 font-bold block">Delivered</span>
                <span className="text-xl font-black text-green-900 mt-1 block">
                  {statusBreakdown.DELIVERED || 0}
                </span>
              </div>
              <div className="p-3 bg-red-50 rounded-xl border border-red-100">
                <span className="text-red-800 font-bold block">Cancelled</span>
                <span className="text-xl font-black text-red-900 mt-1 block">
                  {statusBreakdown.CANCELLED || 0}
                </span>
              </div>
            </div>
          </div>

          {/* Product Performance: Best & Lowest Selling */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Best Sellers */}
            <div className="card p-6 bg-white border border-gray-100 rounded-2xl shadow-sm space-y-4">
              <h3 className="font-black text-base text-gray-900 flex items-center gap-2">
                <TrendingUp size={18} className="text-emerald-600" />
                Best-Selling Products (By Volume)
              </h3>
              <div className="divide-y divide-gray-100 text-xs">
                {(data?.bestSellingProducts || []).map((p, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-gray-900">{p.name}</div>
                      <div className="text-gray-400 text-[11px]">{p.quantity} units sold</div>
                    </div>
                    <div className="font-black text-gray-900">
                      ৳{Number(p.revenue).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Category Performance */}
            <div className="card p-6 bg-white border border-gray-100 rounded-2xl shadow-sm space-y-4">
              <h3 className="font-black text-base text-gray-900 flex items-center gap-2">
                <Layers size={18} className="text-purple-600" />
                Category Performance
              </h3>
              <div className="divide-y divide-gray-100 text-xs">
                {(data?.categoryPerformance || []).map((c, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-gray-900">{c.name}</div>
                      <div className="text-gray-400 text-[11px]">{c.quantity} items purchased</div>
                    </div>
                    <div className="font-black text-purple-700">
                      ৳{Number(c.revenue).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* One-Click CSV Export Center */}
          <div className="card p-6 bg-white border border-gray-100 rounded-2xl shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
              <div>
                <h3 className="font-black text-base text-gray-900 flex items-center gap-2">
                  <Download size={18} className="text-purple-700" />
                  Audit Reports &amp; CSV Export Center
                </h3>
                <p className="text-xs text-gray-400">
                  Export sanitized, accounting-ready data without credentials or sensitive security hashes.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { type: 'sales', label: 'Sales Report', desc: 'Order revenues & payments' },
                { type: 'orders', label: 'Orders Ledger', desc: 'Detailed orders & customer info' },
                { type: 'products', label: 'Product Catalogue', desc: 'SKUs, pricing, & variants' },
                { type: 'customers', label: 'Customers Directory', desc: 'Order frequencies & totals' },
                { type: 'inventory', label: 'Inventory Audit', desc: 'Stock alerts & levels' },
              ].map((rpt) => (
                <div
                  key={rpt.type}
                  className="p-4 rounded-xl border border-gray-200 bg-gray-50/60 hover:bg-white hover:border-purple-300 transition flex flex-col justify-between"
                >
                  <div>
                    <span className="font-bold text-xs text-gray-900 block">{rpt.label}</span>
                    <span className="text-[11px] text-gray-400 block mt-0.5">{rpt.desc}</span>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={exportingType === rpt.type}
                    onClick={() => handleExportCSV(rpt.type)}
                    className="mt-3 w-full text-xs font-bold gap-1.5 justify-center"
                  >
                    <Download size={13} />
                    {exportingType === rpt.type ? 'Exporting...' : 'Download CSV'}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
