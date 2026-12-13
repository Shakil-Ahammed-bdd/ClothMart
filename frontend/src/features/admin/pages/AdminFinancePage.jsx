// frontend/src/features/admin/pages/AdminFinancePage.jsx
import { useState, useEffect } from 'react';
import { CreditCard } from 'lucide-react';
import api from '../../../services/api.js';
import { formatPrice } from '../../../utils/formatters.js';

export default function AdminFinancePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/finance')
      .then((res) => setData(res.data?.data || null))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p className="text-sm text-gray-500 py-10">Loading financial records...</p>;

  const s = data?.summary || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
          <CreditCard size={22} className="text-primary-600" /> Finance &amp; Payment Records
        </h1>
        <p className="text-sm text-gray-500 mt-1">Real Cash on Delivery &amp; order settlement summary from PostgreSQL.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <span className="text-xs font-bold text-gray-500 uppercase">Active Order Volume</span>
          <div className="text-2xl font-black text-gray-900 mt-1">{formatPrice(s.grossNonCancelled || 0)}</div>
        </div>
        <div className="card p-5">
          <span className="text-xs font-bold text-emerald-700 uppercase">Delivered / Settled</span>
          <div className="text-2xl font-black text-emerald-700 mt-1">{formatPrice(s.deliveredRevenue || 0)}</div>
        </div>
        <div className="card p-5">
          <span className="text-xs font-bold text-amber-700 uppercase">Pending COD Collection</span>
          <div className="text-2xl font-black text-amber-700 mt-1">{formatPrice(s.pendingCodAmount || 0)}</div>
        </div>
        <div className="card p-5">
          <span className="text-xs font-bold text-red-600 uppercase">Cancelled (Excluded)</span>
          <div className="text-2xl font-black text-red-600 mt-1">{formatPrice(s.cancelledAmount || 0)}</div>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="text-sm font-bold text-gray-900 mb-4">Recent Order Transactions</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b text-gray-500 uppercase">
                <th className="py-2 pr-4">Order</th>
                <th className="py-2 pr-4">Customer</th>
                <th className="py-2 pr-4">Method</th>
                <th className="py-2 pr-4">Channel</th>
                <th className="py-2 pr-4">Order Status</th>
                <th className="py-2 pr-4">Amount</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {(data?.transactions || []).map((t) => (
                <tr key={t.id} className="border-b last:border-0">
                  <td className="py-2.5 pr-4 font-bold text-gray-900">#{t.id}</td>
                  <td className="py-2.5 pr-4">{t.user?.name}</td>
                  <td className="py-2.5 pr-4">{t.paymentMethod}</td>
                  <td className="py-2.5 pr-4">{t.orderType}</td>
                  <td className="py-2.5 pr-4">{t.status}</td>
                  <td className="py-2.5 pr-4 font-bold">{formatPrice(t.totalAmount)}</td>
                  <td className="py-2.5 text-gray-500">{new Date(t.createdAt).toLocaleDateString('en-BD')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
