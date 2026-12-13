// frontend/src/features/admin/pages/AdminCouponsPage.jsx
import { useState, useEffect } from 'react';
import { Tag, Plus, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import api from '../../../services/api.js';
import Button from '../../../components/common/Button.jsx';

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    code: '',
    discountType: 'PERCENT',
    discountValue: '10',
    minOrderAmount: '0',
    usageLimit: '',
    appliesTo: 'ALL',
    expiresAt: '',
  });
  const [error, setError] = useState('');

  const loadCoupons = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/coupons');
      setCoupons(res.data?.data?.coupons || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadCoupons(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/admin/coupons', {
        ...form,
        discountValue: Number(form.discountValue),
        minOrderAmount: Number(form.minOrderAmount || 0),
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        expiresAt: form.expiresAt || null,
      });
      setForm({ code: '', discountType: 'PERCENT', discountValue: '10', minOrderAmount: '0', usageLimit: '', appliesTo: 'ALL', expiresAt: '' });
      await loadCoupons();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create coupon');
    }
  };

  const toggleActive = async (c) => {
    await api.patch(`/admin/coupons/${c.id}`, { isActive: !c.isActive });
    await loadCoupons();
  };

  const removeCoupon = async (id) => {
    if (!window.confirm('Delete this coupon?')) return;
    await api.delete(`/admin/coupons/${id}`);
    await loadCoupons();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
          <Tag size={22} className="text-primary-600" /> Coupons &amp; Discount Campaigns
        </h1>
        <p className="text-sm text-gray-500 mt-1">Create and manage promotional coupon codes stored in PostgreSQL.</p>
      </div>

      <form onSubmit={handleCreate} className="card p-6 space-y-4">
        <h2 className="text-sm font-bold text-gray-900">Create New Coupon</h2>
        {error && <p className="text-xs text-red-600 font-semibold">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <input className="input uppercase" placeholder="CODE (e.g. WINTER15)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
          <select className="input" value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
            <option value="PERCENT">Percentage (%)</option>
            <option value="FIXED">Fixed (৳)</option>
          </select>
          <input type="number" className="input" placeholder="Value" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} required />
          <input type="number" className="input" placeholder="Min Order ৳" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })} />
          <select className="input" value={form.appliesTo} onChange={(e) => setForm({ ...form, appliesTo: e.target.value })}>
            <option value="ALL">All Orders</option>
            <option value="RETAIL">Retail Only</option>
            <option value="WHOLESALE">Wholesale Only</option>
          </select>
          <input type="date" className="input" value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
        </div>
        <Button type="submit" variant="primary" size="sm"><Plus size={14} /> Create Coupon</Button>
      </form>

      <div className="card p-6">
        {loading ? <p className="text-sm text-gray-500">Loading coupons...</p> : coupons.length === 0 ? (
          <p className="text-sm text-gray-500">No coupons created yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b text-gray-500 uppercase">
                  <th className="py-2 pr-4">Code</th>
                  <th className="py-2 pr-4">Discount</th>
                  <th className="py-2 pr-4">Channel</th>
                  <th className="py-2 pr-4">Min Order</th>
                  <th className="py-2 pr-4">Used</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="py-3 pr-4 font-black text-gray-900">{c.code}</td>
                    <td className="py-3 pr-4">{c.discountType === 'PERCENT' ? `${c.discountValue}%` : `৳${c.discountValue}`}</td>
                    <td className="py-3 pr-4">{c.appliesTo}</td>
                    <td className="py-3 pr-4">৳{c.minOrderAmount}</td>
                    <td className="py-3 pr-4">{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                    <td className="py-3 pr-4">
                      <button type="button" onClick={() => toggleActive(c)} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold ${c.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                        {c.isActive ? <CheckCircle2 size={12} /> : <XCircle size={12} />} {c.isActive ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="py-3 text-right">
                      <button type="button" onClick={() => removeCoupon(c.id)} className="text-red-500 hover:text-red-700"><Trash2 size={14} /></button>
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
