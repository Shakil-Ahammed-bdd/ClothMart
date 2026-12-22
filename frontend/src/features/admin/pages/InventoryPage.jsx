// frontend/src/features/admin/pages/InventoryPage.jsx
// Complete Variant Stock Management, Low Stock Warnings, Stock Adjustments, and Audit Logs.

import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Boxes,
  Search,
  AlertTriangle,
  RotateCcw,
  History,
  Edit3,
} from 'lucide-react';
import { getInventory, adjustStock, getAdjustmentHistory } from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Loader from '../../../components/common/Loader.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Alert from '../../../components/common/Alert.jsx';

export default function InventoryPage() {
  const [variants, setVariants] = useState([]);
  const [metrics, setMetrics] = useState({ totalVariants: 0, totalLowStock: 0, threshold: 10 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  // Filters
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(
    searchParams.get('lowStockOnly') === 'true'
  );
  const [selectedSize, setSelectedSize] = useState('');

  // Stock Adjustment Modal
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustSubmitting, setAdjustSubmitting] = useState(false);

  // Adjustment Audit History Modal
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const fetchInventoryData = async (page = 1) => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await getInventory({
        search,
        size: selectedSize || undefined,
        lowStockOnly,
        page,
        limit: 15,
      });
      setVariants(res.data?.variants || []);
      setMetrics(res.data?.metrics || { totalVariants: 0, totalLowStock: 0, threshold: 10 });
      setPagination(res.data?.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load inventory' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventoryData(1);
  }, [lowStockOnly, selectedSize]);

  const handleOpenAdjust = (variant) => {
    setSelectedVariant(variant);
    setAdjustQty('');
    setAdjustReason('');
    setAdjustModalOpen(true);
  };

  const handleSaveAdjust = async (e) => {
    e.preventDefault();
    if (!selectedVariant) return;

    const qty = parseInt(adjustQty, 10);
    if (isNaN(qty) || qty === 0) {
      alert('Please enter a non-zero adjustment quantity (e.g. +20 or -5)');
      return;
    }

    if (!adjustReason || adjustReason.trim().length < 3) {
      alert('Please provide a valid reason for this stock adjustment');
      return;
    }

    if (selectedVariant.stock + qty < 0) {
      alert(`Cannot reduce stock below 0. Current stock is ${selectedVariant.stock}.`);
      return;
    }

    setAdjustSubmitting(true);
    try {
      await adjustStock({
        variantId: selectedVariant.id,
        changedQuantity: qty,
        reason: adjustReason.trim(),
      });

      setFeedback({
        type: 'success',
        message: `Stock for ${selectedVariant.productName} (${selectedVariant.size}/${selectedVariant.color}) adjusted successfully.`,
      });
      setAdjustModalOpen(false);
      fetchInventoryData(pagination.page);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to adjust stock');
    } finally {
      setAdjustSubmitting(false);
    }
  };

  const handleOpenHistory = async (variantId = null) => {
    setHistoryLoading(true);
    setHistoryModalOpen(true);
    try {
      const res = await getAdjustmentHistory({ variantId: variantId || undefined, limit: 25 });
      setHistoryList(res.data?.history || []);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to load audit history');
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full mb-1">
            <Boxes size={13} /> Warehouse Inventory
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Variant Inventory Control</h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Monitor real-time warehouse stock by SKU, size, and color. Perform audited stock adjustments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleOpenHistory(null)}
            className="gap-1.5 text-xs font-semibold"
          >
            <History size={14} /> Global Audit Trail
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchInventoryData(pagination.page)}
            className="gap-1.5 text-xs"
          >
            <RotateCcw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
        </div>
      </div>

      {feedback && (
        <Alert
          type={feedback.type}
          message={feedback.message}
          dismissible
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5 bg-white border border-gray-100 rounded-2xl shadow-sm">
          <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Managed SKUs</span>
          <div className="text-2xl font-black text-gray-900 mt-1">{metrics.totalVariants}</div>
          <p className="text-xs text-gray-400 mt-0.5">Active product variants in system</p>
        </div>

        <div className="card p-5 bg-white border border-gray-100 rounded-2xl shadow-sm">
          <span className="text-xs font-bold text-amber-600 uppercase tracking-wider">Low Stock SKUs (&le; 10)</span>
          <div className="text-2xl font-black text-amber-700 mt-1">{metrics.totalLowStock}</div>
          <p className="text-xs text-amber-600/80 mt-0.5">Require replenishment soon</p>
        </div>

        <div className="card p-5 bg-white border border-gray-100 rounded-2xl shadow-sm">
          <span className="text-xs font-bold text-purple-600 uppercase tracking-wider">Overselling Protection</span>
          <div className="text-2xl font-black text-purple-700 mt-1">Active</div>
          <p className="text-xs text-purple-600/80 mt-0.5">Atomic DB transactions enabled</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setLowStockOnly(!lowStockOnly)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              lowStockOnly
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <AlertTriangle size={13} />
            {lowStockOnly ? 'Showing Low Stock Only' : 'Filter Low Stock SKUs'}
          </button>

          <select
            value={selectedSize}
            onChange={(e) => setSelectedSize(e.target.value)}
            className="text-xs font-bold border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 outline-none"
          >
            <option value="">All Sizes</option>
            <option value="S">S</option>
            <option value="M">M</option>
            <option value="L">L</option>
            <option value="XL">XL</option>
            <option value="XXL">XXL</option>
            <option value="30">30</option>
            <option value="32">32</option>
            <option value="34">34</option>
          </select>
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search SKU or Product Name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchInventoryData(1)}
            className="text-xs pl-8 pr-3 py-2 border border-gray-200 rounded-lg outline-none focus:ring-1 focus:ring-purple-600 w-64"
          />
        </div>
      </div>

      {/* Inventory Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="py-20">
            <Loader message="Loading warehouse inventory..." />
          </div>
        ) : variants.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <Boxes size={40} className="mx-auto text-gray-300 mb-3" />
            <h3 className="font-bold text-gray-900 text-base mb-1">No SKUs Found</h3>
            <p className="text-xs">Try clearing filters or search term.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Product Name</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4">Color</th>
                  <th className="py-3 px-4">Stock Level</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Stock Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {variants.map((v) => (
                  <tr key={v.id} className="hover:bg-gray-50/70 transition">
                    <td className="py-3 px-4 font-mono font-bold text-gray-900">
                      {v.sku}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-gray-900">{v.productName}</div>
                      <div className="text-[11px] text-gray-400">{v.categoryName}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-gray-800">{v.size}</td>
                    <td className="py-3 px-4 font-semibold text-gray-800">{v.color}</td>
                    <td className="py-3 px-4 font-black text-sm">
                      <span className={v.isOutOfStock ? 'text-red-600' : v.isLowStock ? 'text-amber-600' : 'text-gray-900'}>
                        {v.stock} pcs
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {v.isOutOfStock ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-red-100 text-red-700">
                          Out of Stock
                        </span>
                      ) : v.isLowStock ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-amber-100 text-amber-800">
                          Low Stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">
                          In Stock
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="gap-1 text-xs py-1 px-2.5 font-semibold"
                          onClick={() => handleOpenAdjust(v)}
                        >
                          <Edit3 size={12} /> Adjust
                        </Button>
                        <button
                          onClick={() => handleOpenHistory(v.id)}
                          className="p-1.5 text-gray-400 hover:text-purple-600 transition"
                          title="View Variant Audit History"
                        >
                          <History size={15} />
                        </button>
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
              Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} variants)
            </span>
            <div className="flex gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchInventoryData(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchInventoryData(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Adjust Stock Modal */}
      {adjustModalOpen && selectedVariant && (
        <Modal
          isOpen={adjustModalOpen}
          onClose={() => setAdjustModalOpen(false)}
          title={`Adjust Inventory — ${selectedVariant.sku}`}
        >
          <form onSubmit={handleSaveAdjust} className="space-y-4">
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-xs space-y-1">
              <div className="font-bold text-gray-900 text-sm">{selectedVariant.productName}</div>
              <div className="text-gray-500">
                Size: <strong>{selectedVariant.size}</strong> • Color: <strong>{selectedVariant.color}</strong>
              </div>
              <div className="text-gray-700 pt-1 font-semibold">
                Current Stock: <span className="font-bold text-purple-700">{selectedVariant.stock} units</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Stock Quantity Change <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                value={adjustQty}
                onChange={(e) => setAdjustQty(e.target.value)}
                placeholder="e.g. +25 (to add) or -5 (to deduct)"
                className="input text-xs w-full"
                required
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Enter positive integer to add new stock, negative integer to write off damaged/sold items.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                Audit Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="e.g. Received new shipment from factory, or damaged in transit."
                rows={3}
                className="input text-xs w-full"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setAdjustModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={adjustSubmitting}
                className="font-bold"
              >
                {adjustSubmitting ? 'Updating...' : 'Commit Stock Adjustment'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Audit History Modal */}
      {historyModalOpen && (
        <Modal
          isOpen={historyModalOpen}
          onClose={() => setHistoryModalOpen(false)}
          title="Inventory Adjustment Audit Trail"
          size="lg"
        >
          <div className="space-y-4">
            {historyLoading ? (
              <div className="py-12">
                <Loader message="Loading audit history..." />
              </div>
            ) : historyList.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">
                No inventory adjustments logged yet.
              </div>
            ) : (
              <div className="divide-y divide-gray-100 max-h-96 overflow-y-auto">
                {historyList.map((h) => (
                  <div key={h.id} className="py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-900">
                        {h.productName || `Variant #${h.variantId}`} ({h.size}/{h.color})
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {new Date(h.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-gray-600">
                      <span>Prev: {h.previousStock}</span>
                      <span>&rarr;</span>
                      <span className={h.changedQuantity > 0 ? 'text-green-600 font-bold' : 'text-red-600 font-bold'}>
                        {h.changedQuantity > 0 ? `+${h.changedQuantity}` : h.changedQuantity}
                      </span>
                      <span>&rarr;</span>
                      <span className="font-bold text-gray-900">New: {h.newStock}</span>
                    </div>
                    <div className="text-[11px] text-gray-500">
                      Reason: <em>"{h.reason}"</em> — By {h.adminName}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button variant="secondary" onClick={() => setHistoryModalOpen(false)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
