// frontend/src/features/customer/pages/CustomerOrdersPage.jsx
// Customer Order History & Status Timeline Viewer.

import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  Clock,
  CheckCircle,
  Truck,
  XCircle,
  ArrowRight,
  Calendar,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { getMyOrders, getMyOrderById } from '../../../services/orderService.js';
import Button from '../../../components/common/Button.jsx';
import Modal from '../../../components/common/Modal.jsx';
import OrderProgressTracker from '../../../components/common/OrderProgressTracker.jsx';
import ShipmentTrackingCard from '../../../components/common/ShipmentTrackingCard.jsx';
import { getOrderStageMeta } from '../../../utils/orderWorkflow.js';
import { getOrderPriceBreakdown } from '../../../utils/orderPricing.js';

export default function CustomerOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [orderType, setOrderType] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ totalPages: 1, total: 0 });

  // Details Modal
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const detailReqRef = useRef(0);

  const fetchOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await getMyOrders({
        orderType: orderType === 'ALL' ? undefined : orderType,
        page,
        limit: 10,
      });
      setOrders(res.data?.orders || []);
      setPagination(res.data?.pagination || { totalPages: 1, total: 0 });
    } catch (err) {
      if (!silent) {
        setError(err.response?.data?.message || err.message || 'Failed to load your orders');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [orderType, page]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Live background sync every 30s while tab is visible so admin updates appear automatically
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchOrders({ silent: true });
      }
    }, 30000);
    return () => clearInterval(id);
  }, [fetchOrders]);

  const handleOpenDetails = async (order) => {
    if (!order) return;
    const reqId = ++detailReqRef.current;

    // Open immediately with existing order data (0ms delay), then enrich in background
    setSelectedOrder(order);
    setDetailsLoading(true);
    try {
      const res = await getMyOrderById(order.id);
      if (detailReqRef.current === reqId && res.data) {
        setSelectedOrder(res.data);
      }
    } catch {
      // Keep displaying the order data already loaded from My Orders
    } finally {
      if (detailReqRef.current === reqId) {
        setDetailsLoading(false);
      }
    }
  };

  const getStatusBadge = (status) => {
    const meta = getOrderStageMeta(status);
    const Icon =
      meta.key === 'PENDING'
        ? Clock
        : meta.key === 'STEP_2'
        ? Truck
        : meta.key === 'DELIVERED'
        ? CheckCircle
        : XCircle;
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${meta.className}`}>
        <Icon size={12} /> {meta.label}
      </span>
    );
  };

  return (
    <div className="bg-gray-50 min-h-screen py-10">
      <div className="container-page max-w-5xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-gray-200 mb-8 gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight flex items-center gap-2">
              <Package size={28} className="text-primary-600" />
              My Orders & Fulfillment
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              Track the live processing, dispatch, and delivery timeline of your orders.
            </p>
          </div>

          {/* Filter by Order Channel */}
          <div className="inline-flex p-1 bg-gray-200 rounded-xl">
            <button
              onClick={() => { setOrderType('ALL'); setPage(1); }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                orderType === 'ALL' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              All Orders
            </button>
            <button
              onClick={() => { setOrderType('RETAIL'); setPage(1); }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                orderType === 'RETAIL' ? 'bg-white text-primary-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Retail
            </button>
            <button
              onClick={() => { setOrderType('WHOLESALE'); setPage(1); }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition ${
                orderType === 'WHOLESALE' ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Wholesale
            </button>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="card p-12 text-center text-gray-400">
            <RefreshCw size={28} className="animate-spin mx-auto mb-2 text-primary-600" />
            <p className="text-sm">Fetching your orders...</p>
          </div>
        ) : error ? (
          <div className="card p-6 bg-red-50 text-red-700 text-sm">{error}</div>
        ) : orders.length === 0 ? (
          <div className="card p-12 text-center max-w-md mx-auto">
            <Package size={40} className="text-gray-300 mx-auto mb-3" />
            <h3 className="text-base font-bold text-gray-900 mb-1">No Orders Found</h3>
            <p className="text-xs text-gray-500 mb-6">
              You haven't placed any {orderType !== 'ALL' ? orderType.toLowerCase() : ''} orders yet.
            </p>
            <Button variant="primary" onClick={() => navigate('/shop/retail')}>
              Start Shopping
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="card p-5 sm:p-6 hover:shadow-md transition space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2">
                      <span className="text-base font-black text-gray-900">Order #{order.id}</span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          order.orderType === 'WHOLESALE'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-primary-50 text-primary-700 border border-primary-200'
                        }`}
                      >
                        {order.orderType}
                      </span>
                      {getStatusBadge(order.status)}
                    </div>
                    {order.trackingNumber && (
                      <p className="text-xs text-blue-700 font-semibold mb-1.5">
                        Tracking: {order.trackingNumber} {order.deliveryPartner ? `(${order.deliveryPartner})` : ''}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs text-gray-500">
                      <span className="flex items-center gap-1">
                        <Calendar size={13} /> {new Date(order.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </span>
                      <span>•</span>
                      <span>{order.items?.length || 1} product lines</span>
                      <span>•</span>
                      <span className="font-bold text-gray-900">
                        Total: ৳{Number(order.totalAmount).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="gap-1.5 text-xs font-semibold"
                      onClick={() => handleOpenDetails(order)}
                    >
                      View Details &amp; Timeline <ArrowRight size={14} />
                    </Button>
                  </div>
                </div>

                {/* Unified 3-Step Visual Progress Tracker */}
                <OrderProgressTracker order={order} compact />
              </div>
            ))}

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex justify-center items-center gap-2 pt-6">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="text-xs text-gray-600 font-semibold">
                  Page {page} of {pagination.totalPages}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Order Details Modal */}
        {selectedOrder && (
          <Modal
            isOpen={Boolean(selectedOrder)}
            onClose={() => setSelectedOrder(null)}
            title={`Order Details #${selectedOrder.id}`}
            size="lg"
          >
            <div className="space-y-6">
              {/* Header Status, Delivery & Channel */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div>
                  <span className="text-xs text-gray-500 uppercase font-semibold">Order Status</span>
                  <div className="mt-1">{getStatusBadge(selectedOrder.status)}</div>
                </div>
                <div>
                  <span className="text-xs text-gray-500 uppercase font-semibold">Delivery Tracking</span>
                  <div className="mt-1 text-xs font-bold text-indigo-700">
                    {(selectedOrder.deliveryStatus || selectedOrder.status).replace(/_/g, ' ')}
                  </div>
                  {selectedOrder.trackingNumber && (
                    <div className="text-[11px] text-gray-600 mt-0.5">
                      #{selectedOrder.trackingNumber} {selectedOrder.deliveryPartner ? `· ${selectedOrder.deliveryPartner}` : ''}
                    </div>
                  )}
                </div>
                <div className="sm:text-right">
                  <span className="text-xs text-gray-500 uppercase font-semibold">Order Channel</span>
                  <div className="text-sm font-bold text-gray-900 mt-1">{selectedOrder.orderType} Order</div>
                </div>
              </div>

              {/* Unified 3-Step Visual Progress Tracker */}
              <OrderProgressTracker order={selectedOrder} />

              {/* Courier Shipment Progress & Tracking Link */}
              {detailsLoading && !selectedOrder.shipments && (
                <p className="text-[11px] text-gray-400 italic">Loading live courier tracking...</p>
              )}
              <ShipmentTrackingCard order={selectedOrder} />

              {/* Status History Timeline */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">
                  Fulfillment &amp; Delivery Timeline
                </h4>
                <div className="space-y-3 relative before:absolute before:inset-0 before:left-3 before:w-0.5 before:bg-gray-200 pl-8">
                  {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 ? (
                    selectedOrder.statusHistory.map((step, idx) => (
                      <div key={idx} className="relative">
                        <div className="absolute -left-8 top-1 w-2.5 h-2.5 rounded-full bg-primary-600 ring-4 ring-white" />
                        <div className="text-xs font-bold text-gray-900">
                          {step.status}
                          {step.deliveryStatus && step.deliveryStatus !== step.status
                            ? ` · Delivery: ${step.deliveryStatus.replace(/_/g, ' ')}`
                            : ''}
                        </div>
                        <div className="text-[11px] text-gray-500 mt-0.5">
                          {new Date(step.createdAt).toLocaleString()} {step.notes ? `— ${step.notes}` : ''}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs text-gray-400">Timeline record will update as status progresses.</div>
                  )}
                </div>
              </div>

              {/* Items Purchased (Stored price snapshot) */}
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">
                  Purchased Items ({selectedOrder.items?.length || 0})
                </h4>
                <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                  {selectedOrder.items?.map((item) => (
                    <div key={item.id} className="p-3 bg-white flex items-center justify-between text-xs">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-gray-900">{item.productName}</span>
                          {(item.isPreOrder || selectedOrder.isPreOrder) && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-black uppercase tracking-wide">
                              PRE-ORDER
                            </span>
                          )}
                        </div>
                        <div className="text-gray-500 mt-0.5">
                          Size: <strong>{item.variantSize || item.size || 'N/A'}</strong> • Color: <strong>{item.variantColor || item.color || 'N/A'}</strong>
                        </div>
                        {(item.preOrderExpectedArrival || (selectedOrder.isPreOrder && selectedOrder.preOrderExpectedArrival)) && (
                          <div className="text-[11px] font-semibold text-amber-700 mt-0.5">
                            Est. Arrival: {new Date(item.preOrderExpectedArrival || selectedOrder.preOrderExpectedArrival).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-gray-900">
                          ৳{Number(item.subtotal).toLocaleString()}
                        </div>
                        <div className="text-gray-400 text-[11px]">
                          {item.quantity} x ৳{Number(item.unitPrice).toLocaleString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Address & Payment Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-gray-50 p-4 rounded-xl border border-gray-200">
                <div>
                  <div className="font-bold text-gray-900 mb-1 flex items-center gap-1">
                    <MapPin size={14} className="text-gray-500" /> Delivery Address
                  </div>
                  <div className="text-gray-600 space-y-0.5">
                    <div>{selectedOrder.shippingAddress?.fullName}</div>
                    <div>{selectedOrder.shippingAddress?.phone}</div>
                    <div>{selectedOrder.shippingAddress?.street}</div>
                    <div>{selectedOrder.shippingAddress?.city} {selectedOrder.shippingAddress?.postalCode}</div>
                  </div>
                </div>

                <div>
                  <div className="font-bold text-gray-900 mb-1">Payment &amp; Charges</div>
                  {(() => {
                    const pricing = getOrderPriceBreakdown(selectedOrder);
                    return (
                      <div className="space-y-1 text-gray-600">
                        <div className="flex justify-between">
                          <span>Payment Method:</span>
                          <span className="font-semibold text-gray-900">{String(selectedOrder.paymentMethod || '').replace(/_/g, ' ')}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Product Subtotal:</span>
                          <span className="font-semibold text-gray-900">৳{pricing.subtotal.toLocaleString()}</span>
                        </div>
                        {pricing.discount > 0 && (
                          <div className="flex justify-between text-emerald-700">
                            <span>Discount{pricing.couponCode ? ` (${pricing.couponCode})` : ''}:</span>
                            <span className="font-semibold">-৳{pricing.discount.toLocaleString()}</span>
                          </div>
                        )}
                        {pricing.deliveryCharge !== null && (
                          <div className="flex justify-between">
                            <span>Delivery Charge{pricing.deliveryZoneLabel ? ` (${pricing.deliveryZoneLabel})` : ''}:</span>
                            <span className="font-semibold text-gray-900">৳{pricing.deliveryCharge.toLocaleString()}</span>
                          </div>
                        )}
                        <div className="flex justify-between pt-1 border-t border-gray-200 font-bold text-sm text-gray-900">
                          <span>Final Total:</span>
                          <span className="text-primary-600">৳{pricing.totalAmount.toLocaleString()}</span>
                        </div>
                      </div>
                    );
                  })()}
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
      </div>
    </div>
  );
}
