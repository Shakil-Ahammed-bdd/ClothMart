// frontend/src/features/admin/components/CourierShipmentPanel.jsx
// Admin Orders -> Courier Shipment Booking, Confirmation, Live Tracking Refresh & History.

import { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Send,
  Clock,
  RotateCcw,
} from 'lucide-react';
import {
  getOrderShipments,
  createOrderShipment,
  syncShipmentStatus,
} from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';

const STATUS_BADGE_MAP = {
  PENDING: 'neutral',
  BOOKED: 'info',
  PICKED_UP: 'info',
  IN_TRANSIT: 'purple',
  OUT_FOR_DELIVERY: 'warning',
  DELIVERED: 'success',
  DELIVERY_FAILED: 'danger',
  RETURNED: 'danger',
  CANCELLED: 'danger',
};

export default function CourierShipmentPanel({ order, onOrderUpdated }) {
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [syncingId, setSyncingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showRebookForm, setShowRebookForm] = useState(false);

  const [form, setForm] = useState({
    provider: 'STEADFAST',
    parcelWeight: '0.5',
    itemDescription: '',
    deliveryInstructions: '',
    pickupStoreId: '',
  });

  const loadShipments = useCallback(async () => {
    if (!order?.id) return;
    setLoading(true);
    try {
      const res = await getOrderShipments(order.id);
      setShipments(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load courier shipments.');
    } finally {
      setLoading(false);
    }
  }, [order?.id]);

  useEffect(() => {
    loadShipments();
    const defaultDesc = (order?.items || [])
      .map((i) => `${i.productName} (${i.variantSize}/${i.variantColor}) x${i.quantity}`)
      .join(', ')
      .slice(0, 200);
    setForm((prev) => ({
      ...prev,
      itemDescription: defaultDesc || `ClothMart Order #${order?.id}`,
      deliveryInstructions: order?.deliveryNotes || order?.notes || '',
    }));
    setShowRebookForm(false);
    setError('');
    setSuccess('');
  }, [order?.id, loadShipments]);

  const activeShipment = shipments.find(
    (s) => s.isActive && !['CANCELLED', 'DELIVERY_FAILED'].includes(s.status)
  );
  const canBookOrder = !['CANCELLED', 'DELIVERED'].includes(order?.status);
  const codAmount = order?.paymentMethod === 'CASH_ON_DELIVERY' ? Number(order.totalAmount || 0) : 0;

  const handleBookShipment = async (e) => {
    e.preventDefault();
    if (!order?.id || booking) return;

    const confirmed = window.confirm(
      `Confirm booking ${form.provider} shipment for Order #${order.id} (${order.orderType})?\nCOD Amount: ৳${codAmount.toLocaleString()}`
    );
    if (!confirmed) return;

    setBooking(true);
    setError('');
    setSuccess('');
    try {
      const res = await createOrderShipment(order.id, {
        provider: form.provider,
        parcelWeight: Number(form.parcelWeight) || 0.5,
        itemDescription: form.itemDescription,
        deliveryInstructions: form.deliveryInstructions,
        pickupStoreId: form.pickupStoreId || undefined,
        allowRetry: Boolean(activeShipment && showRebookForm),
      });
      setSuccess(
        `Shipment booked with ${res.data.provider}! Consignment ID: ${
          res.data.consignmentId || res.data.trackingCode || res.data.merchantOrderId
        }`
      );
      setShowRebookForm(false);
      await loadShipments();
      await onOrderUpdated?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Courier shipment booking failed.');
      await loadShipments();
    } finally {
      setBooking(false);
    }
  };

  const handleSync = async (shipmentId) => {
    setSyncingId(shipmentId);
    setError('');
    setSuccess('');
    try {
      const res = await syncShipmentStatus(shipmentId);
      setSuccess(`Live status refreshed: ${res.data.providerStatus || res.data.status}`);
      await loadShipments();
      await onOrderUpdated?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to refresh status from courier API.');
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 uppercase tracking-wide">
          <Truck size={14} /> Courier API Integration (Steadfast / Pathao)
        </div>
        <span className="text-[11px] font-bold text-emerald-800">
          COD Collection: ৳{codAmount.toLocaleString()}
        </span>
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-2.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs flex items-start gap-2">
          <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {loading ? (
        <div className="text-xs text-gray-500 py-2">Loading courier shipments...</div>
      ) : activeShipment ? (
        <div className="bg-white border border-emerald-200 rounded-xl p-3.5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-black text-gray-900">{activeShipment.provider}</span>
              <Badge variant="neutral">{activeShipment.environment}</Badge>
              <Badge variant={STATUS_BADGE_MAP[activeShipment.status] || 'neutral'}>
                {activeShipment.status.replace(/_/g, ' ')}
              </Badge>
              {activeShipment.providerStatus && (
                <span className="text-[11px] text-gray-500">({activeShipment.providerStatus})</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={syncingId === activeShipment.id}
                onClick={() => handleSync(activeShipment.id)}
                className="text-[11px]"
              >
                <RefreshCw size={12} /> Refresh Status
              </Button>
              {canBookOrder && (
                <button
                  type="button"
                  onClick={() => setShowRebookForm((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 text-[11px] font-semibold text-gray-600 hover:bg-gray-50"
                >
                  <RotateCcw size={12} /> {showRebookForm ? 'Cancel Rebook' : 'Rebook'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-gray-50 p-2.5 rounded-lg">
            <div>
              <div className="text-[10px] text-gray-400 uppercase font-bold">Consignment ID</div>
              <div className="font-mono font-bold text-gray-900">
                {activeShipment.consignmentId || '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-gray-400 uppercase font-bold">Tracking Code</div>
              <div className="font-mono font-bold text-gray-900">
                {activeShipment.trackingCode || '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-gray-400 uppercase font-bold">Delivery Charge</div>
              <div className="font-bold text-gray-900">
                {activeShipment.deliveryFee != null
                  ? `৳${Number(activeShipment.deliveryFee).toLocaleString()}`
                  : 'Pending'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-gray-400 uppercase font-bold">Booked At</div>
              <div className="text-gray-700">
                {activeShipment.bookedAt
                  ? new Date(activeShipment.bookedAt).toLocaleString()
                  : '—'}
              </div>
            </div>
          </div>

          {activeShipment.trackingUrl && (
            <div className="flex items-center justify-between text-[11px]">
              <a
                href={activeShipment.trackingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline"
              >
                Open {activeShipment.provider} Tracking Page <ExternalLink size={12} />
              </a>
              {activeShipment.lastSyncedAt && (
                <span className="text-gray-400">
                  Last synced: {new Date(activeShipment.lastSyncedAt).toLocaleString()}
                </span>
              )}
            </div>
          )}

          {activeShipment.statusHistory?.length > 0 && (
            <div className="border-t border-gray-100 pt-2 space-y-1">
              <div className="text-[10px] font-bold uppercase text-gray-400">Shipment Timeline</div>
              {activeShipment.statusHistory.slice(0, 4).map((h) => (
                <div key={h.id} className="flex items-center justify-between text-[11px] text-gray-600">
                  <span className="flex items-center gap-1.5">
                    <Clock size={11} className="text-emerald-600" />
                    <strong>{h.status.replace(/_/g, ' ')}</strong>
                    {h.message ? `— ${h.message}` : ''}
                  </span>
                  <span className="text-[10px] text-gray-400">
                    {new Date(h.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Booking Form (shown when no active shipment or admin explicitly toggles Rebook) */}
      {canBookOrder && (!activeShipment || showRebookForm) && (
        <form onSubmit={handleBookShipment} className="bg-white border border-emerald-200 rounded-xl p-3.5 space-y-3 text-xs">
          {showRebookForm && (
            <div className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              Authorized Rebooking: Confirming will mark the previous shipment inactive and create a new booking.
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                Courier Provider
              </label>
              <select
                value={form.provider}
                onChange={(e) => setForm((p) => ({ ...p, provider: e.target.value }))}
                className="input text-xs py-1.5 bg-white"
              >
                <option value="STEADFAST">Steadfast Courier</option>
                <option value="PATHAO">Pathao Courier</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                Parcel Weight (kg)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={form.parcelWeight}
                onChange={(e) => setForm((p) => ({ ...p, parcelWeight: e.target.value }))}
                className="input text-xs py-1.5 bg-white"
              />
            </div>
            {form.provider === 'PATHAO' && (
              <div>
                <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                  Pathao Store ID (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Uses default if blank"
                  value={form.pickupStoreId}
                  onChange={(e) => setForm((p) => ({ ...p, pickupStoreId: e.target.value }))}
                  className="input text-xs py-1.5 bg-white"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                Item Description
              </label>
              <input
                type="text"
                value={form.itemDescription}
                onChange={(e) => setForm((p) => ({ ...p, itemDescription: e.target.value }))}
                className="input text-xs py-1.5 bg-white"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-gray-500 uppercase block mb-1">
                Delivery Instructions
              </label>
              <input
                type="text"
                placeholder="Optional note for rider..."
                value={form.deliveryInstructions}
                onChange={(e) => setForm((p) => ({ ...p, deliveryInstructions: e.target.value }))}
                className="input text-xs py-1.5 bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={booking} className="text-xs font-bold">
              <Send size={13} /> Book {form.provider} Shipment
            </Button>
          </div>
        </form>
      )}

      {/* Previous failed attempts */}
      {shipments.some((s) => !s.isActive && s.errorMessage) && (
        <div className="text-[11px] text-gray-600 space-y-1">
          <div className="font-bold text-gray-500 uppercase text-[10px]">Previous Failed Attempts</div>
          {shipments
            .filter((s) => !s.isActive && s.errorMessage)
            .slice(0, 2)
            .map((s) => (
              <div key={s.id} className="bg-red-50/70 border border-red-100 rounded-lg px-2.5 py-1.5 text-red-700">
                <strong>{s.provider}</strong> ({new Date(s.createdAt).toLocaleString()}): {s.errorMessage}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
