// frontend/src/features/admin/pages/OrdersPage.jsx
// Complete Admin Order Management with strict lifecycle status enforcement, price snapshots, and audit trail.

import { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Search,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Eye,
  User,
  Truck,
  PhoneCall,
  Package,
} from 'lucide-react';
import {
  getAdminOrders,
  getAdminOrderById,
  updateOrderStatus,
  updateOrderDelivery,
} from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Alert from '../../../components/common/Alert.jsx';
import { BrandTextLoader } from '../../../components/common/Loader.jsx';
import Modal from '../../../components/common/Modal.jsx';
import OrderProgressTracker from '../../../components/common/OrderProgressTracker.jsx';
import CourierShipmentPanel from '../components/CourierShipmentPanel.jsx';
import { getOrderStageMeta } from '../../../utils/orderWorkflow.js';
import { getOrderPriceBreakdown } from '../../../utils/orderPricing.js';

// Unified 3-Step lifecycle transitions (legacy PROCESSING maps cleanly into Step 2)
const ALLOWED_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPED', 'DELIVERED', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'DELIVERED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [], // Terminal
  CANCELLED: [], // Terminal
};

// Valid delivery status transitions
const ALLOWED_DELIVERY_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'PROCESSING', 'READY_FOR_DISPATCH', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'READY_FOR_DISPATCH', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['READY_FOR_DISPATCH', 'SHIPPED', 'CANCELLED'],
  READY_FOR_DISPATCH: ['SHIPPED', 'OUT_FOR_DELIVERY', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED', 'RETURNED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED', 'RETURNED'],
  DELIVERY_FAILED: ['READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY', 'RETURNED', 'CANCELLED'],
  RETURNED: [],
  DELIVERED: [],
  CANCELLED: [],
};

const DELIVERY_STATUS_LIST = [
  'ALL',
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'READY_FOR_DISPATCH',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED',
  'CANCELLED',
];

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [stageCounts, setStageCounts] = useState({
    pendingConfirmationCount: 0,
    confirmedShippedCount: 0,
    deliveredCount: 0,
    cancelledCount: 0,
    awaitingDispatchCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deliveryFilter, setDeliveryFilter] = useState('ALL');
  const [awaitingOnly, setAwaitingOnly] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Order Details Modal State
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [_detailsLoading, setDetailsLoading] = useState(false);
  const [transitionNotes, setTransitionNotes] = useState('');
  const [transitionSubmitting, setTransitionSubmitting] = useState(false);

  // Delivery Update Form State
  const [deliveryForm, setDeliveryForm] = useState({
    deliveryStatus: 'PENDING',
    deliveryPartner: '',
    trackingNumber: '',
    deliveryNotes: '',
  });
  const [deliverySubmitting, setDeliverySubmitting] = useState(false);

  // Cancel Confirmation Modal State
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  const fetchOrders = async (page = 1) => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await getAdminOrders({
        status: statusFilter,
        deliveryStatus: deliveryFilter,
        awaitingDispatch: awaitingOnly ? 'true' : undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        orderType: typeFilter,
        search,
        page,
        limit: 10,
      });
      setOrders(res.data.orders || []);
      const sum = res.data.summary || {};
      setStageCounts({
        pendingConfirmationCount: sum.pendingConfirmationCount || 0,
        confirmedShippedCount: sum.confirmedShippedCount || 0,
        deliveredCount: sum.deliveredCount || 0,
        cancelledCount: sum.cancelledCount || 0,
        awaitingDispatchCount: sum.awaitingDispatchCount || 0,
      });
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load orders' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders(1);
  }, [statusFilter, deliveryFilter, awaitingOnly, typeFilter, dateFrom, dateTo]);

  const syncModalDeliveryForm = (ord) => {
    setDeliveryForm({
      deliveryStatus: ord.deliveryStatus || ord.status || 'PENDING',
      deliveryPartner: ord.deliveryPartner || '',
      trackingNumber: ord.trackingNumber || '',
      deliveryNotes: ord.deliveryNotes || '',
    });
  };

  const handleOpenDetails = async (orderId) => {
    setDetailsLoading(true);
    setTransitionNotes('');
    try {
      const res = await getAdminOrderById(orderId);
      setSelectedOrder(res.data);
      syncModalDeliveryForm(res.data);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load order details' });
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleDeliveryUpdate = async (e) => {
    e.preventDefault();
    if (!selectedOrder || deliverySubmitting) return;

    if (deliveryForm.deliveryStatus === 'CANCELLED') {
      const ok = window.confirm(
        `Cancel order #${selectedOrder.id} via delivery update? Inventory will be restored.`
      );
      if (!ok) return;
    }

    setDeliverySubmitting(true);
    try {
      await updateOrderDelivery(selectedOrder.id, deliveryForm);
      setFeedback({
        type: 'success',
        message: `Order #${selectedOrder.id} delivery updated to ${deliveryForm.deliveryStatus.replace(/_/g, ' ')}.`,
      });
      const refreshed = await getAdminOrderById(selectedOrder.id);
      setSelectedOrder(refreshed.data);
      syncModalDeliveryForm(refreshed.data);
      fetchOrders(pagination.page);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update delivery status',
      });
    } finally {
      setDeliverySubmitting(false);
    }
  };

  const openCancelModal = (ord) => {
    setCancelTarget(ord);
    setCancelReason('');
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget || cancelSubmitting) return;
    if (!cancelReason.trim()) {
      setFeedback({ type: 'error', message: 'Please provide a cancellation reason before cancelling this order.' });
      return;
    }
    setCancelSubmitting(true);
    try {
      await updateOrderStatus(cancelTarget.id, 'CANCELLED', cancelReason.trim());
      setFeedback({
        type: 'success',
        message: `Order #${cancelTarget.id} cancelled successfully. Eligible variant stock has been restored.`,
      });
      const cancelledId = cancelTarget.id;
      setCancelTarget(null);
      setCancelReason('');
      if (selectedOrder?.id === cancelledId) {
        const refreshed = await getAdminOrderById(cancelledId);
        setSelectedOrder(refreshed.data);
        syncModalDeliveryForm(refreshed.data);
      }
      await fetchOrders(pagination.page);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to cancel order',
      });
      setCancelTarget(null);
    } finally {
      setCancelSubmitting(false);
    }
  };

  const handleTransition = async (newStatus) => {
    if (!selectedOrder) return;

    if (newStatus === 'CANCELLED') {
      openCancelModal(selectedOrder);
      return;
    }

    setTransitionSubmitting(true);
    try {
      await updateOrderStatus(selectedOrder.id, newStatus, transitionNotes);
      setFeedback({
        type: 'success',
        message: `Order #${selectedOrder.id} successfully updated to ${newStatus}.`,
      });
      // Refresh modal
      const refreshed = await getAdminOrderById(selectedOrder.id);
      setSelectedOrder(refreshed.data);
      setTransitionNotes('');
      await fetchOrders(pagination.page);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update order lifecycle status',
      });
    } finally {
      setTransitionSubmitting(false);
    }
  };

  const getStatusBadge = (status) => {
    const meta = getOrderStageMeta(status);
    return <Badge variant={meta.badgeVariant}>{meta.label}</Badge>;
  };

  const statusCards = [
    {
      key: 'PENDING',
      title: 'Pending Confirmation',
      subtitle: 'Step 1 · Call to confirm',
      count: stageCounts.pendingConfirmationCount,
      icon: PhoneCall,
      activeClass: 'border-amber-500 ring-2 ring-amber-200 bg-amber-50/40',
      iconClass: 'bg-amber-100 text-amber-700',
      textClass: 'text-amber-800',
    },
    {
      key: 'STEP_2',
      title: 'Confirmed / Packing & Shipped',
      subtitle: 'Step 2 · Pack & courier',
      count: stageCounts.confirmedShippedCount,
      icon: Package,
      activeClass: 'border-blue-500 ring-2 ring-blue-200 bg-blue-50/40',
      iconClass: 'bg-blue-100 text-blue-700',
      textClass: 'text-blue-800',
    },
    {
      key: 'DELIVERED',
      title: 'Delivered',
      subtitle: 'Step 3 · Completed',
      count: stageCounts.deliveredCount,
      icon: CheckCircle2,
      activeClass: 'border-emerald-500 ring-2 ring-emerald-200 bg-emerald-50/40',
      iconClass: 'bg-emerald-100 text-emerald-700',
      textClass: 'text-emerald-800',
    },
    {
      key: 'CANCELLED',
      title: 'Cancelled',
      subtitle: 'Terminal · Stock restored',
      count: stageCounts.cancelledCount,
      icon: XCircle,
      activeClass: 'border-red-500 ring-2 ring-red-200 bg-red-50/40',
      iconClass: 'bg-red-100 text-red-700',
      textClass: 'text-red-700',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full mb-1">
            <ShoppingBag size={13} /> Order Fulfillment
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Order Management</h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Process Cash on Delivery & Bank Transfer orders, enforce lifecycle transitions, and inspect price snapshots.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => fetchOrders(pagination.page)}
          className="gap-2 self-start sm:self-auto text-xs"
        >
          <RotateCcw size={14} className={loading ? 'animate-spin' : ''} /> Refresh Orders
        </Button>
      </div>

      {feedback && (
        <Alert
          type={feedback.type}
          message={feedback.message}
          dismissible
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* 4 Clickable Order Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statusCards.map(({ key, title, subtitle, count, icon: Icon, activeClass, iconClass, textClass }) => {
          const isActive = statusFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setAwaitingOnly(false);
                setStatusFilter(isActive ? 'ALL' : key);
              }}
              className={`text-left bg-white rounded-2xl p-4 border shadow-sm transition hover:shadow-md flex items-center justify-between gap-3 ${
                isActive ? activeClass : 'border-gray-100 hover:border-gray-200'
              }`}
            >
              <div className="min-w-0">
                <p className={`text-xs font-bold truncate ${textClass}`}>{title}</p>
                <p className="text-2xl font-black text-gray-900 mt-1">{count}</p>
                <p className="text-[11px] text-gray-400 mt-0.5 truncate">{subtitle}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconClass}`}>
                <Icon size={20} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Navigation Filter Tabs */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
          {/* Status Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: 'ALL', label: 'All Orders' },
              { key: 'PENDING', label: 'Pending Confirmation' },
              { key: 'STEP_2', label: 'Confirmed / Shipped' },
              { key: 'DELIVERED', label: 'Delivered' },
              { key: 'CANCELLED', label: 'Cancelled' },
            ].map((st) => (
              <button
                key={st.key}
                onClick={() => setStatusFilter(st.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  statusFilter === st.key
                    ? 'bg-purple-700 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {st.label}
              </button>
            ))}
            <button
              onClick={() => setAwaitingOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5 ${
                awaitingOnly
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              <Truck size={13} /> Awaiting Dispatch ({stageCounts.awaitingDispatchCount})
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search ID, name, phone, tracking..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchOrders(1)}
              className="text-xs pl-8 pr-3 py-2 border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-purple-600 w-full md:w-64"
            />
          </div>
        </div>

        {/* Secondary Filters: Channel, Delivery Status, Date Range */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-gray-100 text-xs">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs font-bold border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:ring-1 focus:ring-purple-600 outline-none"
          >
            <option value="ALL">All Channels</option>
            <option value="RETAIL">Retail Orders</option>
            <option value="WHOLESALE">Wholesale Orders</option>
          </select>

          <select
            value={deliveryFilter}
            onChange={(e) => setDeliveryFilter(e.target.value)}
            className="text-xs font-bold border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 focus:ring-1 focus:ring-purple-600 outline-none"
          >
            {DELIVERY_STATUS_LIST.map((ds) => (
              <option key={ds} value={ds}>
                {ds === 'ALL' ? 'All Delivery Statuses' : `Delivery: ${ds.replace(/_/g, ' ')}`}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <span className="text-gray-400 font-semibold">From:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1 text-gray-700"
            />
            <span className="text-gray-400 font-semibold">To:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="text-xs border border-gray-200 rounded-lg px-2 py-1 text-gray-700"
            />
          </div>

          <Button variant="secondary" size="sm" onClick={() => fetchOrders(1)} className="text-xs py-1">
            Apply
          </Button>
        </div>
      </div>

      {/* Orders Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="py-16">
            <BrandTextLoader compact message="Loading orders..." />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <ShoppingBag size={40} className="mx-auto text-gray-300 mb-3" />
            <h3 className="font-bold text-gray-900 text-base mb-1">No orders found</h3>
            <p className="text-xs">No orders match the selected filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Order ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Total Amount</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Order Status</th>
                  <th className="py-3 px-4">Delivery Status</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50/70 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-gray-900">
                      #{ord.id}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-gray-900">{ord.customerName || 'Customer'}</div>
                      <div className="text-[11px] text-gray-400">{ord.customerPhone || ord.customerEmail}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                          ord.orderType === 'WHOLESALE'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {ord.orderType}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-gray-900">
                      ৳{Number(ord.totalAmount).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-gray-600 font-medium">
                      {ord.paymentMethod?.replace(/_/g, ' ')}
                    </td>
                    <td className="py-3.5 px-4">
                      {getStatusBadge(ord.status)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        <Truck size={11} /> {(ord.deliveryStatus || ord.status).replace(/_/g, ' ')}
                      </span>
                      {ord.trackingNumber && (
                        <div className="text-[10px] text-gray-400 mt-0.5 font-mono">
                          #{ord.trackingNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-gray-500 text-[11px]">
                      {new Date(ord.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {ALLOWED_TRANSITIONS[ord.status]?.includes('CANCELLED') && (
                          <Button
                            variant="danger"
                            size="sm"
                            className="gap-1 text-xs font-semibold py-1 px-2.5"
                            onClick={() => openCancelModal(ord)}
                          >
                            <XCircle size={13} /> Cancel
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          size="sm"
                          className="gap-1.5 text-xs font-semibold py-1 px-2.5"
                          onClick={() => handleOpenDetails(ord.id)}
                        >
                          <Eye size={13} /> Details
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs">
            <span className="text-gray-500 font-medium">
              Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} orders)
            </span>
            <div className="flex gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchOrders(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchOrders(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Order Details & Lifecycle Modal */}
      {selectedOrder && (
        <Modal
          isOpen={Boolean(selectedOrder)}
          onClose={() => setSelectedOrder(null)}
          title={`Order Fulfillment #${selectedOrder.id}`}
          size="lg"
        >
          <div className="space-y-6">
            {/* Header info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200 text-xs">
              <div>
                <span className="text-gray-500 font-semibold uppercase text-[10px]">Order Channel</span>
                <div className="font-bold text-gray-900 mt-0.5">{selectedOrder.orderType} Order</div>
              </div>
              <div>
                <span className="text-gray-500 font-semibold uppercase text-[10px]">Current Status</span>
                <div className="mt-0.5">{getStatusBadge(selectedOrder.status)}</div>
              </div>
              <div>
                <span className="text-gray-500 font-semibold uppercase text-[10px]">Order Billed Total</span>
                <div className="font-black text-purple-700 text-sm mt-0.5">
                  ৳{Number(selectedOrder.totalAmount).toLocaleString()}
                </div>
              </div>
            </div>

            {/* Unified 3-Step Progress Tracker */}
            <OrderProgressTracker order={selectedOrder} compact />

            {/* Lifecycle Status Transition Actions */}
            <div className="p-4 bg-purple-50/50 border border-purple-100 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-purple-900 uppercase tracking-wide">
                  Next Order Stage Action
                </span>
                <span className="text-[11px] text-gray-500">
                  3-step workflow enforced
                </span>
              </div>

              {ALLOWED_TRANSITIONS[selectedOrder.status]?.length > 0 ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {ALLOWED_TRANSITIONS[selectedOrder.status].map((nextSt) => {
                      const label =
                        nextSt === 'CONFIRMED'
                          ? 'Confirm Order'
                          : nextSt === 'SHIPPED'
                          ? 'Mark as Shipped'
                          : nextSt === 'DELIVERED'
                          ? 'Mark as Delivered'
                          : 'Cancel Order';
                      return (
                        <Button
                          key={nextSt}
                          variant={nextSt === 'CANCELLED' ? 'danger' : 'primary'}
                          size="sm"
                          disabled={transitionSubmitting}
                          onClick={() => handleTransition(nextSt)}
                          className="text-xs font-bold gap-1.5 py-1.5"
                        >
                          {nextSt === 'CANCELLED' ? (
                            <XCircle size={14} />
                          ) : nextSt === 'SHIPPED' ? (
                            <Truck size={14} />
                          ) : (
                            <CheckCircle2 size={14} />
                          )}
                          {label}
                        </Button>
                      );
                    })}
                  </div>

                  <div>
                    <input
                      type="text"
                      placeholder="Optional admin transition note (reason / courier tracking #)..."
                      value={transitionNotes}
                      onChange={(e) => setTransitionNotes(e.target.value)}
                      className="input text-xs w-full bg-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-white rounded-lg border border-gray-200 text-xs text-gray-600 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>
                    This order is in terminal state (<strong>{selectedOrder.status}</strong>). No further transitions permitted.
                  </span>
                </div>
              )}
            </div>

            {/* Delivery & Dispatch Management Panel */}
            <form onSubmit={handleDeliveryUpdate} className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900 uppercase tracking-wide flex items-center gap-1.5">
                  <Truck size={14} /> Delivery &amp; Dispatch Tracking
                </span>
                <span className="text-[11px] font-bold text-indigo-700">
                  Current: {(selectedOrder.deliveryStatus || selectedOrder.status).replace(/_/g, ' ')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                    Next Delivery Status
                  </label>
                  <select
                    value={deliveryForm.deliveryStatus}
                    onChange={(e) => setDeliveryForm((prev) => ({ ...prev, deliveryStatus: e.target.value }))}
                    className="input text-xs bg-white py-1.5"
                  >
                    <option value={selectedOrder.deliveryStatus || selectedOrder.status}>
                      Keep: {(selectedOrder.deliveryStatus || selectedOrder.status).replace(/_/g, ' ')}
                    </option>
                    {(ALLOWED_DELIVERY_TRANSITIONS[selectedOrder.deliveryStatus || selectedOrder.status] || []).map((ds) => (
                      <option key={ds} value={ds}>
                        {ds.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                    Delivery Partner / Courier
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ClothMart Express, RedX, Pathao"
                    value={deliveryForm.deliveryPartner}
                    onChange={(e) => setDeliveryForm((prev) => ({ ...prev, deliveryPartner: e.target.value }))}
                    className="input text-xs bg-white py-1.5"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                    Tracking Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. TRK-DHK-10042"
                    value={deliveryForm.trackingNumber}
                    onChange={(e) => setDeliveryForm((prev) => ({ ...prev, trackingNumber: e.target.value }))}
                    className="input text-xs bg-white py-1.5"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="Delivery notes (dispatch bay, rider phone, failed reason)..."
                  value={deliveryForm.deliveryNotes}
                  onChange={(e) => setDeliveryForm((prev) => ({ ...prev, deliveryNotes: e.target.value }))}
                  className="input text-xs bg-white flex-1 py-1.5"
                />
                <Button type="submit" variant="primary" size="sm" loading={deliverySubmitting} className="text-xs font-bold shrink-0">
                  Save Delivery Update
                </Button>
              </div>
            </form>

            {/* Courier API Shipment Booking & Live Tracking */}
            <CourierShipmentPanel
              order={selectedOrder}
              onOrderUpdated={async () => {
                const refreshed = await getAdminOrderById(selectedOrder.id);
                setSelectedOrder(refreshed.data);
                syncModalDeliveryForm(refreshed.data);
                fetchOrders(pagination.page);
              }}
            />

            {/* Purchased Items (Stored Price Snapshots) */}
            <div>
              <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Itemized Price Snapshots ({selectedOrder.items?.length || 0})
              </h4>
              <div className="border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100">
                {selectedOrder.items?.map((item) => (
                  <div key={item.id} className="p-3 bg-white flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-gray-900">{item.productName}</div>
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        Size: <strong>{item.variantSize || item.size || 'N/A'}</strong> • Color: <strong>{item.variantColor || item.color || 'N/A'}</strong>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-gray-900">
                        ৳{Number(item.subtotal).toLocaleString()}
                      </div>
                      <div className="text-[10px] text-gray-400">
                        {item.quantity} units @ ৳{Number(item.unitPrice).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Delivery & Customer Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-gray-50 p-4 rounded-xl border border-gray-200">
              <div>
                <div className="font-bold text-gray-900 mb-1 flex items-center gap-1">
                  <User size={13} className="text-gray-500" /> Customer & Shipping
                </div>
                <div className="text-gray-600 space-y-0.5">
                  <div>{selectedOrder.shippingAddress?.fullName || selectedOrder.user?.name}</div>
                  <div>Phone: {selectedOrder.shippingAddress?.phone || selectedOrder.user?.phone}</div>
                  <div>Email: {selectedOrder.user?.email}</div>
                  <div>Address: {selectedOrder.shippingAddress?.street}, {selectedOrder.shippingAddress?.city}</div>
                </div>
              </div>

              <div>
                <div className="font-bold text-gray-900 mb-1">Payment &amp; Price Breakdown</div>
                {(() => {
                  const pricing = getOrderPriceBreakdown(selectedOrder);
                  return (
                    <div className="text-gray-600 space-y-1">
                      <div className="flex justify-between">
                        <span>Payment Mode:</span>
                        <strong className="text-gray-900">{String(selectedOrder.paymentMethod || '').replace(/_/g, ' ')}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Product Subtotal:</span>
                        <strong className="text-gray-900">৳{pricing.subtotal.toLocaleString()}</strong>
                      </div>
                      {pricing.discount > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Discount{pricing.couponCode ? ` (${pricing.couponCode})` : ''}:</span>
                          <strong>-৳{pricing.discount.toLocaleString()}</strong>
                        </div>
                      )}
                      {pricing.deliveryCharge !== null && (
                        <div className="flex justify-between">
                          <span>Delivery Charge{pricing.deliveryZoneLabel ? ` (${pricing.deliveryZoneLabel})` : ''}:</span>
                          <strong className="text-gray-900">৳{pricing.deliveryCharge.toLocaleString()}</strong>
                        </div>
                      )}
                      <div className="flex justify-between pt-1 border-t border-gray-200 font-bold text-gray-900">
                        <span>Final Payable:</span>
                        <span className="text-purple-700">৳{pricing.totalAmount.toLocaleString()}</span>
                      </div>
                      <div className="text-[11px] text-gray-400 pt-0.5">
                        Placed: {new Date(selectedOrder.createdAt).toLocaleString()}
                      </div>
                      {selectedOrder.notes && (
                        <div className="mt-1 p-2 bg-white rounded border border-gray-200 text-gray-700">
                          <strong>Customer Note:</strong> {selectedOrder.notes}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Audit History Timeline */}
            <div>
              <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Order Status History Audit Trail
              </h4>
              <div className="space-y-2 bg-gray-50 p-4 rounded-xl border border-gray-200 text-xs">
                {selectedOrder.statusHistory?.map((h) => (
                  <div key={h.id} className="flex items-start justify-between border-b border-gray-200/60 pb-2 last:border-b-0 last:pb-0">
                    <div>
                      <span className="font-bold text-gray-900">
                        {h.status}
                        {h.deliveryStatus && h.deliveryStatus !== h.status
                          ? ` · Delivery: ${h.deliveryStatus.replace(/_/g, ' ')}`
                          : ''}
                      </span>
                      {h.notes && <p className="text-[11px] text-gray-600 mt-0.5">{h.notes}</p>}
                    </div>
                    <div className="text-right text-[10px] text-gray-400">
                      <div>{new Date(h.createdAt).toLocaleString()}</div>
                      {h.changedBy && <div>By: {h.changedBy.name}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setSelectedOrder(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {/* Cancel Order Confirmation Modal */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => (cancelSubmitting ? null : setCancelTarget(null))}
        title={`Cancel Order #${cancelTarget?.id || ''}`}
        size="sm"
      >
        <div className="space-y-4 text-xs">
          <div className="w-11 h-11 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto">
            <XCircle size={22} />
          </div>
          <p className="text-center text-gray-600">
            Are you sure you want to cancel{' '}
            <strong>
              {cancelTarget?.orderType} Order #{cancelTarget?.id}
            </strong>
            ? Available variant stock will be restored to warehouse inventory exactly once. Existing order history will remain preserved.
          </p>
          <div>
            <label className="block font-bold text-gray-700 mb-1">
              Cancellation Reason <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={2}
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Customer requested cancellation or out of stock..."
              className="input text-xs resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCancelTarget(null)}
              disabled={cancelSubmitting}
            >
              Go Back
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={handleConfirmCancel}
              disabled={cancelSubmitting}
              className="font-bold"
            >
              {cancelSubmitting ? 'Cancelling...' : 'Confirm Cancel Order'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
