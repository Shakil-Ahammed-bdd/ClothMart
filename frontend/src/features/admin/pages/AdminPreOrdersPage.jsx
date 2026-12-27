// frontend/src/features/admin/pages/AdminPreOrdersPage.jsx
// Dedicated Admin Pre-Order Management reusing existing Products & Orders.

import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Package, ShoppingBag, RefreshCw, Save, ExternalLink } from 'lucide-react';
import { getAdminPreOrders, updateAdminPreOrderOrder } from '../services/adminService.js';
import Loader from '../../../components/common/Loader.jsx';
import Alert from '../../../components/common/Alert.jsx';
import { formatPrice } from '../../../utils/formatters.js';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../../../utils/productImage.js';

export default function AdminPreOrdersPage() {
  const [data, setData] = useState({ summary: {}, stages: [], products: [], orders: [] });
  const [activeTab, setActiveTab] = useState('orders');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [productFilter, setProductFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  const loadPreOrders = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAdminPreOrders({
        status: statusFilter,
        productId: productFilter || undefined,
      });
      setData(res.data || { summary: {}, stages: [], products: [], orders: [] });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load pre-orders.' });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, productFilter]);

  useEffect(() => {
    loadPreOrders();
  }, [loadPreOrders]);

  const handleSaveOrder = async (order) => {
    const draft = drafts[order.id] || {};
    try {
      setSavingId(order.id);
      setFeedback(null);
      await updateAdminPreOrderOrder(order.id, {
        preOrderFulfillmentStage: draft.preOrderFulfillmentStage ?? order.preOrderFulfillmentStage ?? 'PRE_ORDER_RECEIVED',
        preOrderExpectedArrival:
          draft.preOrderExpectedArrival !== undefined
            ? draft.preOrderExpectedArrival || null
            : order.preOrderExpectedArrival || null,
      });
      setFeedback({ type: 'success', message: `Pre-Order #${order.id} updated successfully.` });
      await loadPreOrders();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to update pre-order.' });
    } finally {
      setSavingId(null);
    }
  };

  const { summary = {}, stages = [], products = [], orders = [] } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-gray-900 flex items-center gap-2">
            <Clock className="text-amber-600" size={22} />
            Pre-Order Management
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Track advance-order products, committed quantities, arrival dates, and fulfillment stages.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/products"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50"
          >
            <ExternalLink size={14} /> Manage Products
          </Link>
          <button
            type="button"
            onClick={loadPreOrders}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {feedback && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Pre-Order Products', value: summary.totalPreOrderProducts ?? 0, sub: `${summary.openPreOrderProducts ?? 0} currently open` },
          { label: 'Committed Units', value: summary.totalCommittedUnits ?? 0, sub: 'Tracked separately from stock' },
          { label: 'Pre-Order Orders', value: summary.totalPreOrderOrders ?? 0, sub: `${summary.pendingOrders ?? 0} pending` },
          { label: 'Awaiting Arrival', value: summary.awaitingArrivalOrders ?? 0, sub: `${summary.confirmedOrders ?? 0} confirmed` },
        ].map((card) => (
          <div key={card.label} className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{card.label}</p>
            <p className="text-2xl font-black text-gray-900 mt-1">{card.value}</p>
            <p className="text-[11px] text-gray-500 mt-0.5">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Tabs + Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                activeTab === 'orders' ? 'bg-amber-100 text-amber-900' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <ShoppingBag size={14} /> Pre-Order Orders ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                activeTab === 'products' ? 'bg-amber-100 text-amber-900' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <Package size={14} /> Pre-Order Products ({products.length})
            </button>
          </div>

          {activeTab === 'orders' && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={productFilter}
                onChange={(e) => setProductFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg bg-white"
              >
                <option value="">All Pre-Order Products</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-gray-200 rounded-lg bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PROCESSING">Processing</option>
                <option value="SHIPPED">Shipped</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          )}
        </div>

        {loading ? (
          <div className="p-8"><Loader message="Loading pre-orders..." /></div>
        ) : activeTab === 'products' ? (
          products.length === 0 ? (
            <div className="p-10 text-center text-sm text-gray-500">
              No Pre-Order products configured yet. Open <strong>Products &amp; Variants</strong> to enable Pre-Order on any product.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Channel</th>
                    <th className="py-3 px-4">Retail / Wholesale</th>
                    <th className="py-3 px-4">Pre-Ordered / Limit</th>
                    <th className="py-3 px-4">Expected Arrival</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.imageUrl || PRODUCT_IMAGE_PLACEHOLDER}
                            alt={p.name}
                            className="w-10 h-10 rounded-lg object-cover border border-gray-100 shrink-0"
                          />
                          <div>
                            <p className="font-bold text-gray-900">{p.name}</p>
                            <p className="text-[10px] text-gray-400">{p.category?.name || 'Uncategorized'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        {p.showOnRetail && p.showOnWholesale ? 'Both' : p.showOnRetail ? 'Retail' : 'Wholesale'}
                      </td>
                      <td className="py-3 px-4 font-semibold text-gray-900">
                        {formatPrice(p.retailPrice)} / {formatPrice(p.wholesalePrice)}
                      </td>
                      <td className="py-3 px-4 font-bold text-amber-800">
                        {p.preOrderSoldCount} / {p.preOrderQuantityLimit ?? '∞'}
                      </td>
                      <td className="py-3 px-4 text-gray-700">
                        {p.preOrderExpectedArrival
                          ? new Date(p.preOrderExpectedArrival).toLocaleDateString()
                          : p.preOrderEstimatedDelivery || 'TBA'}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.preOrderOpen ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>
                          {p.preOrderOpen ? 'Open' : 'Closed'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            No Pre-Order orders match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] font-bold">
                <tr>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Fulfillment Stage</th>
                  <th className="py-3 px-4">Expected Arrival</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orders.map((o) => {
                  const draft = drafts[o.id] || {};
                  const currentStage = draft.preOrderFulfillmentStage ?? o.preOrderFulfillmentStage ?? 'PRE_ORDER_RECEIVED';
                  const currentArrival =
                    draft.preOrderExpectedArrival !== undefined
                      ? draft.preOrderExpectedArrival
                      : o.preOrderExpectedArrival
                      ? String(o.preOrderExpectedArrival).slice(0, 10)
                      : '';
                  return (
                    <tr key={o.id} className="hover:bg-gray-50/60">
                      <td className="py-3 px-4 font-bold text-gray-900">
                        #{o.id}
                        <span className="block text-[10px] font-normal text-gray-400">{o.orderType} • {o.status}</span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-gray-900">{o.user?.name || 'Customer'}</p>
                        <p className="text-[10px] text-gray-400">{o.user?.email}</p>
                      </td>
                      <td className="py-3 px-4 max-w-[220px]">
                        {(o.items || []).map((it) => (
                          <div key={it.id} className="truncate text-gray-700">
                            {it.quantity}× {it.productName} ({it.variantSize}/{it.variantColor})
                          </div>
                        ))}
                      </td>
                      <td className="py-3 px-4 font-bold text-gray-900">{formatPrice(o.totalAmount)}</td>
                      <td className="py-3 px-4">
                        <select
                          value={currentStage}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [o.id]: { ...prev[o.id], preOrderFulfillmentStage: e.target.value },
                            }))
                          }
                          className="px-2 py-1 text-[11px] border border-gray-200 rounded-lg bg-white"
                        >
                          {stages.map((s) => (
                            <option key={s.key} value={s.key}>{s.label}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="date"
                          value={currentArrival}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [o.id]: { ...prev[o.id], preOrderExpectedArrival: e.target.value },
                            }))
                          }
                          className="px-2 py-1 text-[11px] border border-gray-200 rounded-lg bg-white"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          disabled={savingId === o.id}
                          onClick={() => handleSaveOrder(o)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-600 text-white text-[11px] font-bold hover:bg-primary-700 disabled:opacity-50"
                        >
                          <Save size={12} /> {savingId === o.id ? 'Saving...' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
