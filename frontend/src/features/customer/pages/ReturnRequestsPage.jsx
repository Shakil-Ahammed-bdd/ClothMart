// frontend/src/features/customer/pages/ReturnRequestsPage.jsx
import { useState, useEffect } from 'react';
import { RefreshCw, ImagePlus, CheckCircle2, AlertCircle, X, Loader2 } from 'lucide-react';
import { getMyOrders } from '../../../services/orderService.js';
import * as storefrontService from '../../../services/storefrontService.js';
import Button from '../../../components/common/Button.jsx';

export default function ReturnRequestsPage() {
  const [orders, setOrders] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const [orderId, setOrderId] = useState('');
  const [orderItemId, setOrderItemId] = useState('');
  const [type, setType] = useState('EXCHANGE');
  const [reason, setReason] = useState('Size does not fit');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [ordRes, retRes] = await Promise.all([
        getMyOrders({ limit: 30 }),
        storefrontService.getMyReturns(),
      ]);
      const eligible = (ordRes.data?.orders || []).filter((o) =>
        ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(o.status)
      );
      setOrders(eligible);
      setRequests(retRes.data?.requests || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedOrder = orders.find((o) => String(o.id) === String(orderId));

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, 4 - images.length);
    if (!files.length) return;
    try {
      setUploading(true);
      const res = await storefrontService.uploadReturnImages(files);
      setImages((prev) => [...prev, ...(res.data?.images || []).map((i) => i.url)].slice(0, 4));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload photos.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSuccess('');
    try {
      setSubmitting(true);
      await storefrontService.createReturnRequest({
        orderId: Number(orderId),
        orderItemId: orderItemId ? Number(orderItemId) : undefined,
        type,
        reason,
        description,
        images,
      });
      setSuccess('Your return/exchange request has been submitted for Admin review.');
      setDescription('');
      setImages([]);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen py-10">
      <div className="container-page max-w-5xl space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 flex items-center gap-2">
            <RefreshCw size={24} className="text-primary-600" /> Return & Exchange Requests
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Request a size exchange or return for eligible confirmed/delivered orders.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-4">
          <h2 className="text-base font-bold text-gray-900">Submit New Request</h2>
          {success && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 size={16} /> {success}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="label">Select Eligible Order *</label>
              <select className="input" value={orderId} onChange={(e) => { setOrderId(e.target.value); setOrderItemId(''); }} required>
                <option value="">-- Choose Order --</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    Order #{o.id} ({o.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Item (Optional)</label>
              <select className="input" value={orderItemId} onChange={(e) => setOrderItemId(e.target.value)} disabled={!selectedOrder}>
                <option value="">All / General</option>
                {(selectedOrder?.items || []).map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.productName} ({it.variantSize}/{it.variantColor})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Request Type *</label>
              <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="EXCHANGE">Size / Variant Exchange</option>
                <option value="RETURN">Return & Refund</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label">Reason *</label>
            <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="Size does not fit">Size does not fit</option>
              <option value="Defective or damaged item">Defective or damaged item</option>
              <option value="Wrong product or color delivered">Wrong product or color delivered</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="label">Details *</label>
            <textarea
              rows={3}
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain the size needed or defect observed..."
              required
            />
          </div>

          <div>
            <label className="label">Photos (Optional, up to 4)</label>
            <div className="flex flex-wrap gap-3">
              {images.map((url, idx) => (
                <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => setImages((p) => p.filter((_, i) => i !== idx))} className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5">
                    <X size={12} />
                  </button>
                </div>
              ))}
              {images.length < 4 && (
                <label className="w-16 h-16 rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 hover:border-primary-500 cursor-pointer">
                  {uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
                  <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={handlePhotoUpload} className="hidden" />
                </label>
              )}
            </div>
          </div>

          <Button type="submit" variant="primary" disabled={submitting || uploading || orders.length === 0}>
            {submitting ? 'Submitting...' : 'Submit Request'}
          </Button>
          {orders.length === 0 && !loading && (
            <p className="text-xs text-amber-700">You currently have no confirmed or delivered orders eligible for return/exchange.</p>
          )}
        </form>

        <div className="card p-6">
          <h2 className="text-base font-bold text-gray-900 mb-4">My Return & Exchange History</h2>
          {requests.length === 0 ? (
            <p className="text-xs text-gray-500">No return or exchange requests yet.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <div key={r.id} className="p-4 rounded-xl border border-gray-200 bg-gray-50 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">Request #{r.id} ({r.type}) — Order #{r.orderId}</span>
                    <span className="px-2 py-0.5 rounded-full font-bold bg-primary-50 text-primary-700">{r.status}</span>
                  </div>
                  <p className="text-gray-700"><strong>Reason:</strong> {r.reason}</p>
                  <p className="text-gray-600">{r.description}</p>
                  {r.resolution && <p className="text-emerald-800 bg-emerald-50 p-2 rounded-lg mt-1"><strong>Resolution:</strong> {r.resolution}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
