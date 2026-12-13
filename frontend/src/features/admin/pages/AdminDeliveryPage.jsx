// frontend/src/features/admin/pages/AdminDeliveryPage.jsx
import { useState, useEffect } from 'react';
import { Truck, Search } from 'lucide-react';
import { getAdminOrders, updateOrderDelivery } from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import { formatPrice } from '../../../utils/formatters.js';

const DELIVERY_STATUSES = ['PENDING', 'PACKED', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'DELIVERY_FAILED'];

export default function AdminDeliveryPage() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [msg, setMsg] = useState('');

  const loadShipments = async () => {
    try {
      setLoading(true);
      const res = await getAdminOrders({
        deliveryStatus: filter || undefined,
        search: search || undefined,
        limit: 30,
      });
      setOrders(res.data?.orders || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadShipments(); }, [filter]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await updateOrderDelivery(editing.id, {
        deliveryStatus: editing.deliveryStatus,
        trackingNumber: editing.trackingNumber || '',
        deliveryPartner: editing.deliveryPartner || '',
        deliveryNotes: editing.deliveryNotes || '',
      });
      setMsg(`Shipment for Order #${editing.id} updated.`);
      setEditing(null);
      await loadShipments();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Could not update delivery status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
            <Truck size={22} className="text-primary-600" /> Delivery &amp; Shipment Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">Track courier partners, tracking IDs, and customer delivery progress.</p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input className="input pl-8 py-1.5 text-xs" placeholder="Search order / tracking" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && loadShipments()} />
          </div>
          <select className="input py-1.5 text-xs w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All Shipments</option>
            {DELIVERY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {msg && <div className="p-3 rounded-xl bg-primary-50 border border-primary-200 text-primary-800 text-xs font-semibold">{msg}</div>}

      {editing && (
        <form onSubmit={handleSave} className="card p-5 space-y-3 border-primary-200">
          <h2 className="text-sm font-bold text-gray-900">Update Shipment — Order #{editing.id}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select className="input text-xs" value={editing.deliveryStatus} onChange={(e) => setEditing({ ...editing, deliveryStatus: e.target.value })}>
              {DELIVERY_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input className="input text-xs" placeholder="Courier Partner (e.g. Pathao, Steadfast)" value={editing.deliveryPartner || ''} onChange={(e) => setEditing({ ...editing, deliveryPartner: e.target.value })} />
            <input className="input text-xs" placeholder="Tracking Number" value={editing.trackingNumber || ''} onChange={(e) => setEditing({ ...editing, trackingNumber: e.target.value })} />
            <input className="input text-xs" placeholder="Delivery Notes" value={editing.deliveryNotes || ''} onChange={(e) => setEditing({ ...editing, deliveryNotes: e.target.value })} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="primary">Save Shipment</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>
      )}

      <div className="card p-6">
        {loading ? <p className="text-sm text-gray-500">Loading shipments...</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b text-gray-500 uppercase">
                  <th className="py-2 pr-3">Order</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Order Status</th>
                  <th className="py-2 pr-3">Delivery Status</th>
                  <th className="py-2 pr-3">Courier / Tracking</th>
                  <th className="py-2 pr-3">Total</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b last:border-0">
                    <td className="py-3 pr-3 font-bold text-gray-900">#{o.id} ({o.orderType})</td>
                    <td className="py-3 pr-3">{o.user?.name}<br /><span className="text-gray-400">{o.shippingAddress?.city}</span></td>
                    <td className="py-3 pr-3">{o.status}</td>
                    <td className="py-3 pr-3 font-bold text-primary-700">{o.deliveryStatus}</td>
                    <td className="py-3 pr-3">{o.deliveryPartner || '—'} {o.trackingNumber ? `(${o.trackingNumber})` : ''}</td>
                    <td className="py-3 pr-3 font-bold">{formatPrice(o.totalAmount)}</td>
                    <td className="py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => setEditing({ ...o })}>Update</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
