// frontend/src/features/customer/pages/TrackOrderPage.jsx
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Truck, CheckCircle2, Clock, Package, XCircle, AlertCircle } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { getMyOrders, getMyOrderById } from '../../../services/orderService.js';
import * as storefrontService from '../../../services/storefrontService.js';
import { formatPrice } from '../../../utils/formatters.js';
import Button from '../../../components/common/Button.jsx';

const DELIVERY_STEPS = ['PENDING', 'PACKED', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export default function TrackOrderPage() {
  const { isAuthenticated } = useAuth();
  const [orderIdInput, setOrderIdInput] = useState('');
  const [contactInput, setContactInput] = useState('');
  const [myOrders, setMyOrders] = useState([]);
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      getMyOrders({ limit: 10 })
        .then((res) => setMyOrders(res.data?.orders || []))
        .catch(() => {});
    }
  }, [isAuthenticated]);

  const handleTrack = async (e) => {
    e.preventDefault();
    setError('');
    setTrackedOrder(null);
    if (!orderIdInput.trim()) {
      setError('Please enter your Order ID.');
      return;
    }

    try {
      setLoading(true);
      if (isAuthenticated && !contactInput.trim()) {
        const res = await getMyOrderById(orderIdInput.trim());
        setTrackedOrder(res.data);
      } else {
        if (!contactInput.trim()) {
          setError('Please enter the phone number or email used for this order.');
          setLoading(false);
          return;
        }
        const res = await storefrontService.trackOrder(orderIdInput.trim(), contactInput.trim());
        setTrackedOrder(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not find a matching order.');
    } finally {
      setLoading(false);
    }
  };

  const selectMyOrder = async (id) => {
    setOrderIdInput(String(id));
    setError('');
    try {
      setLoading(true);
      const res = await getMyOrderById(id);
      setTrackedOrder(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load order tracking.');
    } finally {
      setLoading(false);
    }
  };

  const currentStepIdx = trackedOrder
    ? DELIVERY_STEPS.indexOf(trackedOrder.deliveryStatus || 'PENDING')
    : -1;

  return (
    <div className="bg-gray-50 min-h-screen py-10">
      <div className="container-page max-w-4xl">
        <div className="text-center mb-8">
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">Track Your Order</h1>
          <p className="text-sm text-gray-500 mt-1">
            Check live order confirmation, courier dispatch, and delivery status.
          </p>
        </div>

        <form onSubmit={handleTrack} className="card p-6 mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label htmlFor="track-order-id" className="label">Order Number *</label>
            <input
              id="track-order-id"
              type="number"
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              placeholder="e.g. 94"
              className="input"
              required
            />
          </div>
          <div>
            <label htmlFor="track-contact" className="label">
              {isAuthenticated ? 'Phone or Email (Optional)' : 'Phone or Email *'}
            </label>
            <input
              id="track-contact"
              type="text"
              value={contactInput}
              onChange={(e) => setContactInput(e.target.value)}
              placeholder="017XXXXXXXX or email"
              className="input"
              required={!isAuthenticated}
            />
          </div>
          <Button type="submit" variant="primary" disabled={loading} className="w-full">
            <Search size={16} /> {loading ? 'Checking...' : 'Track Order'}
          </Button>
        </form>

        {isAuthenticated && myOrders.length > 0 && (
          <div className="mb-6">
            <p className="text-xs font-bold uppercase text-gray-500 mb-2">Quick Select Recent Orders</p>
            <div className="flex flex-wrap gap-2">
              {myOrders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => selectMyOrder(o.id)}
                  className="px-3 py-1.5 text-xs font-bold bg-white border border-gray-200 rounded-xl hover:border-primary-500"
                >
                  Order #{o.id} ({o.status})
                </button>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2 mb-6">
            <AlertCircle size={16} /> {error}
          </div>
        )}

        {trackedOrder && (
          <div className="card p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-black text-gray-900">Order #{trackedOrder.id}</h2>
                <p className="text-xs text-gray-500">
                  Placed on {new Date(trackedOrder.createdAt).toLocaleString('en-BD')} • {trackedOrder.orderType}
                </p>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary-50 text-primary-700 border border-primary-200">
                  {trackedOrder.status === 'CANCELLED' ? <XCircle size={13} /> : <Truck size={13} />}
                  {trackedOrder.status} • {trackedOrder.deliveryStatus}
                </span>
                <p className="text-sm font-black text-gray-900 mt-1">{formatPrice(trackedOrder.totalAmount)}</p>
              </div>
            </div>

            {trackedOrder.status !== 'CANCELLED' && (
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                {DELIVERY_STEPS.map((step, idx) => {
                  const done = idx <= currentStepIdx;
                  return (
                    <div
                      key={step}
                      className={`p-3 rounded-xl border text-center ${
                        done ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-gray-50 border-gray-200 text-gray-400'
                      }`}
                    >
                      <div className="flex justify-center mb-1">
                        {done ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                      </div>
                      <span className="text-[10px] font-bold block">{step.replaceAll('_', ' ')}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {(trackedOrder.trackingNumber || trackedOrder.deliveryPartner) && (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex flex-wrap gap-6">
                {trackedOrder.deliveryPartner && (
                  <span><strong>Courier:</strong> {trackedOrder.deliveryPartner}</span>
                )}
                {trackedOrder.trackingNumber && (
                  <span><strong>Tracking #:</strong> {trackedOrder.trackingNumber}</span>
                )}
              </div>
            )}

            {trackedOrder.statusHistory?.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase text-gray-500 mb-3">Status History</h3>
                <div className="space-y-2">
                  {trackedOrder.statusHistory.map((h) => (
                    <div key={h.id} className="flex items-start gap-3 text-xs bg-gray-50 p-3 rounded-xl">
                      <Package size={14} className="text-primary-600 mt-0.5 shrink-0" />
                      <div>
                        <span className="font-bold text-gray-900">{h.status}</span>
                        {h.deliveryStatus && <span className="text-gray-500"> ({h.deliveryStatus})</span>}
                        {h.notes && <p className="text-gray-600 mt-0.5">{h.notes}</p>}
                        <span className="text-[10px] text-gray-400 block mt-0.5">
                          {new Date(h.createdAt).toLocaleString('en-BD')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isAuthenticated && (
              <div className="pt-2 flex justify-end">
                <Link to="/orders" className="text-xs font-bold text-primary-600 hover:underline">
                  View Full Order History →
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
