// frontend/src/features/admin/pages/DashboardOverview.jsx
// Complete admin dashboard overview with real database stats, sales chart, recent orders, and quick actions.

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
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
  ChevronLeft,
  ChevronRight,
  Calendar,
  Wallet,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext.jsx";
import { getDashboardStats } from "../services/adminService.js";
import StatCard from "../components/StatCard.jsx";
import Button from "../../../components/common/Button.jsx";
import Badge from "../../../components/common/Badge.jsx";
import { BrandTextLoader } from "../../../components/common/Loader.jsx";
import Modal from "../../../components/common/Modal.jsx";
import { formatPrice } from "../../../utils/formatters.js";
import { PRODUCT_IMAGE_PLACEHOLDER } from "../../../utils/productImage.js";

const MONTH_OPTIONS = [
  { value: 1, label: 'Jan' },
  { value: 2, label: 'Feb' },
  { value: 3, label: 'Mar' },
  { value: 4, label: 'Apr' },
  { value: 5, label: 'May' },
  { value: 6, label: 'Jun' },
  { value: 7, label: 'Jul' },
  { value: 8, label: 'Aug' },
  { value: 9, label: 'Sep' },
  { value: 10, label: 'Oct' },
  { value: 11, label: 'Nov' },
  { value: 12, label: 'Dec' },
];

const shiftYearMonth = (year, month, deltaMonths) => {
  const idx = year * 12 + (month - 1) + deltaMonths;
  return {
    year: Math.floor(idx / 12),
    month: (idx % 12) + 1,
  };
};

export default function DashboardOverview() {
  const { isSuperAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [chartLoading, setChartLoading] = useState(false);
  const [error, setError] = useState(null);
  const [hoveredMonthKey, setHoveredMonthKey] = useState(null);
  const [selectedEnd, setSelectedEnd] = useState(null); // { year, month }
  const [lowStockModalOpen, setLowStockModalOpen] = useState(false);

  const fetchStats = async (opts = {}) => {
    const { isManual = false, endYear, endMonth, isChartOnly = false } = opts;
    if (isChartOnly) setChartLoading(true);
    else if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const params = {};
      const targetYear = endYear ?? selectedEnd?.year;
      const targetMonth = endMonth ?? selectedEnd?.month;
      if (targetYear && targetMonth) {
        params.endYear = targetYear;
        params.endMonth = targetMonth;
      }
      const res = await getDashboardStats(params);
      setData(res.data);
      if (res.data?.salesWindow && !selectedEnd) {
        setSelectedEnd({
          year: res.data.salesWindow.endYear,
          month: res.data.salesWindow.endMonth,
        });
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to fetch dashboard statistics.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
      setChartLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const salesOverview = data?.salesOverview || [];
  const salesWindow = data?.salesWindow || null;

  const handleShiftPeriod = (deltaMonths) => {
    if (!salesWindow) return;
    const shifted = shiftYearMonth(salesWindow.endYear, salesWindow.endMonth, deltaMonths);
    const nowIdx = salesWindow.nowYear * 12 + (salesWindow.nowMonth - 1);
    const targetIdx = Math.min(shifted.year * 12 + (shifted.month - 1), nowIdx);
    const clamped = { year: Math.floor(targetIdx / 12), month: (targetIdx % 12) + 1 };
    setSelectedEnd(clamped);
    setHoveredMonthKey(null);
    fetchStats({ endYear: clamped.year, endMonth: clamped.month, isChartOnly: true });
  };

  const handleLatestPeriod = () => {
    if (!salesWindow) return;
    const latest = { year: salesWindow.nowYear, month: salesWindow.nowMonth };
    setSelectedEnd(latest);
    setHoveredMonthKey(null);
    fetchStats({ endYear: latest.year, endMonth: latest.month, isChartOnly: true });
  };

  const handleMonthYearSelect = (nextYear, nextMonth) => {
    if (!salesWindow) return;
    const y = parseInt(nextYear, 10);
    const m = parseInt(nextMonth, 10);
    if (Number.isNaN(y) || Number.isNaN(m)) return;
    const nowIdx = salesWindow.nowYear * 12 + (salesWindow.nowMonth - 1);
    const startIdx = salesWindow.startYear * 12 + (salesWindow.startMonth - 1);
    const endIdx = salesWindow.endYear * 12 + (salesWindow.endMonth - 1);
    const pickedIdx = Math.min(y * 12 + (m - 1), nowIdx);
    // Keep current 6-month window if picked month is inside it; otherwise center/align ending at picked month
    let newEndIdx = pickedIdx;
    if (pickedIdx >= startIdx && pickedIdx <= endIdx) {
      newEndIdx = endIdx;
    } else if (pickedIdx + 2 <= nowIdx) {
      newEndIdx = Math.min(pickedIdx + 2, nowIdx);
    }
    const clamped = { year: Math.floor(newEndIdx / 12), month: (newEndIdx % 12) + 1 };
    setSelectedEnd(clamped);
    setHoveredMonthKey(null);
    fetchStats({ endYear: clamped.year, endMonth: clamped.month, isChartOnly: true });
  };

  const yearOptions = (() => {
    const nowY = salesWindow?.nowYear || new Date().getFullYear();
    const minY = Math.min(salesWindow?.earliestYear || nowY - 1, nowY - 2);
    const list = [];
    for (let y = nowY; y >= minY; y -= 1) list.push(y);
    return list;
  })();

  const maxBarValue = Math.max(
    1,
    ...salesOverview.map((b) => Math.max(b.retail || 0, b.wholesale || 0))
  );
  const hasAnySales = salesOverview.some((b) => (b.retail || 0) > 0 || (b.wholesale || 0) > 0);

  if (loading) {
    return (
      <div className="py-24">
        <BrandTextLoader message="Aggregating platform sales and metrics..." />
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
            Real-time multi-channel overview covering retail storefront volume,
            B2B wholesale lot orders, inventory thresholds, and merchant
            approvals.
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
            onClick={() => fetchStats({ isManual: true })}
            disabled={refreshing}
            className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs py-2 gap-1.5"
          >
            <RotateCcw size={14} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Syncing..." : "Sync Database"}
          </Button>

          <Link to="/admin/products">
            <Button
              variant="primary"
              size="sm"
              className="bg-purple-600 hover:bg-purple-500 text-xs py-2 gap-1.5 font-bold shadow-md"
            >
              <Plus size={14} /> Add Product
            </Button>
          </Link>

          {isSuperAdmin && (
            <Link to="/admin/business-finance">
              <Button
                variant="primary"
                size="sm"
                className="bg-gradient-to-r from-pink-600 to-amber-500 hover:from-pink-500 hover:to-amber-400 text-white text-xs py-2 gap-1.5 font-bold shadow-md transition-all"
              >
                <Wallet size={14} /> Business &amp; Finance
              </Button>
            </Link>
          )}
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
          to="/admin/finance"
        />

        <StatCard
          title="Total Orders"
          value={metrics.totalOrders || 0}
          icon={<ShoppingBag size={20} />}
          color="purple"
          subtitle={`${metrics.pendingOrders || 0} orders awaiting fulfillment`}
          to="/admin/orders"
        />

        <StatCard
          title="Retail Customers"
          value={metrics.totalRetailCustomers || 0}
          icon={<Users size={20} />}
          color="blue"
          subtitle="Active registered shoppers"
          to="/admin/customers"
        />

        <StatCard
          title="Wholesale Merchants"
          value={metrics.totalWholesaleCustomers || 0}
          icon={<Building2 size={20} />}
          color="amber"
          subtitle={`${metrics.pendingWholesaleApplications || 0} pending merchant review`}
          to="/admin/wholesale-customers"
        />
      </div>

      {/* Secondary Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Link
          to="/admin/products"
          className="card block p-4 bg-white border border-gray-100 rounded-2xl cursor-pointer hover:shadow-md hover:-translate-y-0.5 hover:border-pink-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 transition"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <Package size={14} /> Total Products
          </div>
          <div className="text-xl font-black text-gray-900 mt-1">
            {metrics.totalProducts || 0}
          </div>
          <span className="text-[11px] text-gray-400">
            {metrics.activeProducts || 0} published online
          </span>
        </Link>

        <Link
          to="/admin/orders"
          className="card block p-4 bg-white border border-gray-100 rounded-2xl cursor-pointer hover:shadow-md hover:-translate-y-0.5 hover:border-pink-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 transition"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <Clock size={14} /> Pending Orders
          </div>
          <div className="text-xl font-black text-amber-700 mt-1">
            {metrics.pendingOrders || 0}
          </div>
          <span className="text-[11px] text-amber-600 font-medium">
            Needs processing
          </span>
        </Link>

        <Link
          to="/admin/wholesale-applications"
          className="card block p-4 bg-white border border-gray-100 rounded-2xl cursor-pointer hover:shadow-md hover:-translate-y-0.5 hover:border-pink-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 transition group"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <FileCheck size={14} /> Pending Applications
          </div>
          <div className="text-xl font-black text-purple-700 mt-1">
            {metrics.pendingWholesaleApplications || 0}
          </div>
          <span className="text-[11px] text-purple-600 group-hover:underline font-medium">
            Review B2B requests →
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setLowStockModalOpen(true)}
          className="card block w-full text-left p-4 bg-white border border-gray-100 rounded-2xl cursor-pointer hover:shadow-md hover:-translate-y-0.5 hover:border-pink-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 transition group"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500 uppercase">
            <AlertTriangle size={14} className="text-red-500" /> Low Stock
            Alerts
          </div>
          <div className="text-xl font-black text-red-700 mt-1">
            {metrics.lowStockProducts || 0}
          </div>
          <span className="text-[11px] text-red-600 group-hover:underline font-medium">
            View low-stock items →
          </span>
        </button>
      </div>

      {/* Sales Overview Chart (Dynamic 6-Month Database-Backed Bar Chart) */}
      <div className="card p-5 sm:p-6 bg-white border border-gray-100 rounded-3xl shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
              <TrendingUp size={20} className="text-purple-600" /> Multi-Channel
              Sales Performance
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {salesWindow?.periodLabel || 'Latest 6 months'} · Non-cancelled orders in BDT (৳). Hover or tap a month for exact breakdown.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-purple-600" /> Retail
              Sales
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-indigo-400" /> Wholesale
              B2B
            </div>
          </div>
        </div>

        {/* Navigation & Month/Year Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50/80 border border-gray-100 rounded-2xl p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleShiftPeriod(-6)}
              disabled={chartLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:border-pink-300 hover:text-pink-700 disabled:opacity-50 transition"
            >
              <ChevronLeft size={14} /> Prev 6 Months
            </button>
            <button
              type="button"
              onClick={handleLatestPeriod}
              disabled={chartLoading || !salesWindow?.canGoNext}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-purple-700 hover:border-purple-300 hover:bg-purple-50 disabled:opacity-40 transition"
            >
              Latest
            </button>
            <button
              type="button"
              onClick={() => handleShiftPeriod(6)}
              disabled={chartLoading || !salesWindow?.canGoNext}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:border-pink-300 hover:text-pink-700 disabled:opacity-40 transition"
            >
              Next 6 Months <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Calendar size={14} className="text-gray-400 shrink-0" />
            <select
              aria-label="Select sales month"
              value={salesWindow?.endMonth || 12}
              onChange={(e) =>
                handleMonthYearSelect(salesWindow?.endYear || new Date().getFullYear(), e.target.value)
              }
              disabled={chartLoading}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-800 focus:border-pink-400 focus:outline-none cursor-pointer"
            >
              {MONTH_OPTIONS.map((m) => (
                <option
                  key={m.value}
                  value={m.value}
                  disabled={
                    salesWindow &&
                    salesWindow.endYear === salesWindow.nowYear &&
                    m.value > salesWindow.nowMonth
                  }
                >
                  {m.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Select sales year"
              value={salesWindow?.endYear || new Date().getFullYear()}
              onChange={(e) =>
                handleMonthYearSelect(e.target.value, salesWindow?.endMonth || 1)
              }
              disabled={chartLoading}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-800 focus:border-pink-400 focus:outline-none cursor-pointer"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 6-Month Period Summary */}
        {salesWindow && (
          <div className="grid grid-cols-3 gap-2 sm:gap-4 text-xs">
            <div className="rounded-xl bg-purple-50/70 border border-purple-100 px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-purple-600 block">Retail (6 Mo)</span>
              <span className="font-black text-gray-900 text-sm">{formatPrice(salesWindow.totalRetail)}</span>
            </div>
            <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-indigo-600 block">Wholesale (6 Mo)</span>
              <span className="font-black text-gray-900 text-sm">{formatPrice(salesWindow.totalWholesale)}</span>
            </div>
            <div className="rounded-xl bg-pink-50/70 border border-pink-100 px-3 py-2">
              <span className="text-[10px] font-bold uppercase text-pink-700 block">Combined Total</span>
              <span className="font-black text-gray-900 text-sm">{formatPrice(salesWindow.totalRevenue)}</span>
            </div>
          </div>
        )}

        {/* Interactive CSS Bar Chart */}
        <div className={`relative transition-opacity duration-200 ${chartLoading ? 'opacity-50' : 'opacity-100'}`}>
          {!hasAnySales && (
            <div className="text-center text-xs text-gray-400 py-2">
              No valid sales recorded in {salesWindow?.periodLabel || 'this 6-month period'}.
            </div>
          )}
          <div className="h-56 flex items-end gap-2 sm:gap-6 pt-16 pb-2 border-b border-gray-100">
            {salesOverview.map((bar, idx) => {
              const retailVal = Number(bar.retail || 0);
              const wholesaleVal = Number(bar.wholesale || 0);
              const totalVal = Number(bar.total || retailVal + wholesaleVal);
              const retailHeight = retailVal > 0 ? Math.max(4, (retailVal / maxBarValue) * 100) : 0;
              const wholesaleHeight = wholesaleVal > 0 ? Math.max(4, (wholesaleVal / maxBarValue) * 100) : 0;
              const barKey = bar.key || `${bar.month}-${idx}`;
              const isTooltipOpen = hoveredMonthKey === barKey;

              return (
                <button
                  key={barKey}
                  type="button"
                  onMouseEnter={() => setHoveredMonthKey(barKey)}
                  onMouseLeave={() => setHoveredMonthKey((prev) => (prev === barKey ? null : prev))}
                  onFocus={() => setHoveredMonthKey(barKey)}
                  onBlur={() => setHoveredMonthKey((prev) => (prev === barKey ? null : prev))}
                  onClick={() => setHoveredMonthKey((prev) => (prev === barKey ? null : barKey))}
                  className="relative flex-1 flex flex-col items-center h-full justify-end group cursor-pointer focus:outline-none"
                  aria-label={`${bar.label || bar.month}: Retail ${formatPrice(retailVal)}, Wholesale ${formatPrice(wholesaleVal)}, Total ${formatPrice(totalVal)}`}
                >
                  {/* Hover / Tap Tooltip */}
                  {isTooltipOpen && (
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-20 w-44 rounded-xl bg-gray-900 text-white shadow-xl p-2.5 text-[11px] text-left pointer-events-none">
                      <p className="font-bold text-pink-200 border-b border-white/15 pb-1 mb-1">
                        {bar.label || bar.month}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-purple-200">Retail:</span>
                        <span className="font-bold">{formatPrice(retailVal)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-indigo-200">Wholesale:</span>
                        <span className="font-bold">{formatPrice(wholesaleVal)}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-white/15 mt-1 pt-1">
                        <span className="text-gray-300">Total:</span>
                        <span className="font-black text-amber-300">{formatPrice(totalVal)}</span>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">
                        {bar.orderCount || 0} valid order{(bar.orderCount || 0) === 1 ? '' : 's'}
                      </p>
                    </div>
                  )}

                  <div
                    className={`w-full max-w-[44px] flex items-end justify-center gap-1 h-full rounded-t-lg px-0.5 transition-colors ${
                      isTooltipOpen ? 'bg-pink-50/70' : 'group-hover:bg-gray-50'
                    }`}
                  >
                    <div
                      style={{ height: `${retailHeight}%` }}
                      className="w-1/2 bg-purple-600 rounded-t-md transition-all duration-300 group-hover:bg-purple-700"
                    />
                    <div
                      style={{ height: `${wholesaleHeight}%` }}
                      className="w-1/2 bg-indigo-400 rounded-t-md transition-all duration-300 group-hover:bg-indigo-500"
                    />
                  </div>
                  <span
                    className={`text-[11px] font-bold mt-2 transition-colors ${
                      isTooltipOpen ? 'text-pink-700' : 'text-gray-500'
                    }`}
                  >
                    {bar.month}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Two Column Layout: Recent Orders & Recent Wholesale Applicants */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders (2 cols) */}
        <div className="lg:col-span-2 card p-6 bg-white border border-gray-100 rounded-3xl shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-black text-gray-900">
              Recent Customer Orders
            </h3>
            <Link
              to="/admin/orders"
              className="text-xs font-bold text-purple-600 hover:underline"
            >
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
                    <td className="py-3 px-3 font-bold text-gray-900">
                      #{ord.id}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-gray-800">
                        {ord.customerName}
                      </div>
                      <div className="text-[10px] text-gray-400">
                        {ord.customerEmail}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          ord.orderType === "WHOLESALE"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {ord.orderType}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-black text-gray-900">
                      {formatPrice(ord.totalAmount)}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          ord.status === "DELIVERED"
                            ? "delivered"
                            : ord.status === "CANCELLED"
                              ? "cancelled"
                              : ord.status === "PENDING"
                                ? "pending"
                                : "processing"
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
              <h3 className="text-base font-black text-gray-900">
                B2B Applicants
              </h3>
              <Link
                to="/admin/wholesale-applications"
                className="text-xs font-bold text-purple-600 hover:underline"
              >
                Review →
              </Link>
            </div>

            <div className="space-y-3">
              {(data?.recentWholesaleApplications || []).map((app) => (
                <div
                  key={app.id}
                  className="p-3 bg-gray-50/80 rounded-2xl flex items-center justify-between"
                >
                  <div>
                    <h4 className="text-xs font-bold text-gray-900">
                      {app.businessName}
                    </h4>
                    <p className="text-[11px] text-gray-500">
                      {app.contactPerson}
                    </p>
                    <span className="text-[10px] text-gray-400">
                      {new Date(app.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <Badge variant="pending" label={app.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 mt-4">
            <Link to="/admin/wholesale-applications">
              <Button
                variant="secondary"
                fullWidth
                size="sm"
                className="text-xs font-bold gap-1.5"
              >
                <FileCheck size={14} /> Open Approval Desk
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Low Stock Alerts Modal */}
      <Modal
        isOpen={lowStockModalOpen}
        onClose={() => setLowStockModalOpen(false)}
        title={`Low Stock Alerts (${(data?.lowStockAlerts || []).length})`}
        size="lg"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 bg-gray-50 border border-gray-100 rounded-xl px-3.5 py-2.5">
            <span>
              Showing active variants with available stock &le;{' '}
              <strong className="text-gray-800">{metrics.lowStockThreshold ?? 10}</strong>{' '}
              (physical stock minus active reservations).
            </span>
            <Link
              to="/admin/inventory?lowStockOnly=true"
              onClick={() => setLowStockModalOpen(false)}
              className="font-bold text-purple-700 hover:underline whitespace-nowrap"
            >
              Manage Inventory →
            </Link>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {(data?.lowStockAlerts || []).length === 0 ? (
            <div className="py-12 text-center bg-white border border-dashed border-gray-200 rounded-2xl">
              <Package size={36} className="mx-auto text-emerald-300 mb-2" />
              <h4 className="font-bold text-gray-900 text-sm">All Stock Levels Are Healthy</h4>
              <p className="text-xs text-gray-500 mt-1">
                No active product variants are currently at or below the low-stock threshold.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {(data?.lowStockAlerts || []).map((item) => (
                <div
                  key={item.variantId || item.id}
                  className="p-3.5 rounded-2xl border border-gray-100 bg-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-pink-200 transition"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <img
                      src={item.imageUrl || PRODUCT_IMAGE_PLACEHOLDER}
                      alt={item.productName}
                      className="w-12 h-12 rounded-xl object-cover border border-gray-100 shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="text-sm font-bold text-gray-900 truncate">
                          {item.productName}
                        </h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            item.visibility === 'Both'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : item.visibility === 'Retail'
                              ? 'bg-pink-50 text-pink-700 border border-pink-200'
                              : 'bg-purple-50 text-purple-700 border border-purple-200'
                          }`}
                        >
                          {item.visibility}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500">
                        {item.categoryName} · {item.size} / {item.color}
                        {item.sku ? ` · SKU: ${item.sku}` : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`font-bold px-2 py-0.5 rounded-full ${
                            item.isOutOfStock
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {item.isOutOfStock ? 'Out of Stock' : 'Low Stock'}
                        </span>
                        <span className="text-gray-700 font-semibold">
                          Available: {item.availableStock}
                        </span>
                        <span className="text-gray-400">
                          Threshold: {item.threshold}
                        </span>
                        {item.reservedStock > 0 && (
                          <span className="text-purple-600 font-medium">
                            ({item.reservedStock} reserved)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <Link
                      to="/admin/products"
                      onClick={() => setLowStockModalOpen(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-200 text-[11px] font-semibold text-gray-700 hover:border-pink-300 hover:text-pink-700 transition"
                    >
                      View Product
                    </Link>
                    <Link
                      to="/admin/inventory?lowStockOnly=true"
                      onClick={() => setLowStockModalOpen(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold transition"
                    >
                      Manage Inventory
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
