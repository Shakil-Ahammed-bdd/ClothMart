// frontend/src/features/admin/pages/AdminEngagementPage.jsx
// Admin management for Customer Reviews, Return/Exchange Requests, Support Tickets, and Newsletter Subscribers.

import { useState, useEffect, useCallback } from 'react';
import { Star, RefreshCw, MessageSquare, Mail, CheckCircle2, EyeOff, XCircle } from 'lucide-react';
import api from '../../../services/api.js';
import Button from '../../../components/common/Button.jsx';

export default function AdminEngagementPage() {
  const [tab, setTab] = useState('reviews');
  const [reviews, setReviews] = useState([]);
  const [returns, setReturns] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const loadTab = useCallback(async () => {
    try {
      setLoading(true);
      if (tab === 'reviews') {
        const res = await api.get('/admin/reviews');
        setReviews(res.data?.data?.reviews || []);
      } else if (tab === 'returns') {
        const res = await api.get('/admin/returns');
        setReturns(res.data?.data?.requests || []);
      } else if (tab === 'support') {
        const res = await api.get('/admin/support');
        setTickets(res.data?.data?.tickets || []);
      } else {
        const res = await api.get('/admin/newsletter');
        setSubscribers(res.data?.data?.subscribers || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    loadTab();
  }, [loadTab]);

  const moderateReview = async (id, status) => {
    await api.patch(`/admin/reviews/${id}/moderate`, { status });
    setNotice(`Review #${id} marked as ${status}.`);
    loadTab();
  };

  const updateReturn = async (id, status) => {
    const resolution = window.prompt(`Optional resolution note for ${status}:`, '') ?? '';
    await api.patch(`/admin/returns/${id}`, { status, resolution });
    setNotice(`Return/Exchange #${id} updated to ${status}.`);
    loadTab();
  };

  const updateTicket = async (id, status) => {
    const adminReply = window.prompt(`Optional reply to customer for ticket #${id}:`, '') ?? '';
    await api.patch(`/admin/support/${id}`, { status, adminReply });
    setNotice(`Support ticket #${id} updated to ${status}.`);
    loadTab();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-gray-900">Customer Engagement &amp; Moderation</h1>
        <p className="text-sm text-gray-500 mt-1">
          Moderate product reviews, process return/exchange requests, reply to support tickets, and view newsletter subscribers.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'reviews', label: 'Product Reviews', icon: <Star size={15} /> },
          { id: 'returns', label: 'Returns & Exchanges', icon: <RefreshCw size={15} /> },
          { id: 'support', label: 'Support Tickets', icon: <MessageSquare size={15} /> },
          { id: 'newsletter', label: 'Newsletter Subscribers', icon: <Mail size={15} /> },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); setNotice(''); }}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 border transition ${
              tab === t.id
                ? 'bg-primary-600 text-white border-primary-600 shadow-sm'
                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <div className="card p-6">
        {loading ? (
          <p className="text-sm text-gray-500">Loading...</p>
        ) : tab === 'reviews' ? (
          reviews.length === 0 ? (
            <p className="text-sm text-gray-500">No customer reviews submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r.id} className="p-4 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">{r.product?.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold">{r.rating} ★</span>
                      <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 font-bold">{r.status}</span>
                      {r.isVerifiedPurchase && <span className="text-emerald-700 font-bold">Verified Purchase</span>}
                    </div>
                    <p className="text-gray-500">By {r.user?.name} ({r.user?.email})</p>
                    {r.title && <p className="font-semibold text-gray-800">{r.title}</p>}
                    <p className="text-gray-700">{r.comment}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => moderateReview(r.id, 'APPROVED')}>
                      <CheckCircle2 size={13} /> Approve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => moderateReview(r.id, 'HIDDEN')}>
                      <EyeOff size={13} /> Hide
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => moderateReview(r.id, 'REJECTED')}>
                      <XCircle size={13} /> Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === 'returns' ? (
          returns.length === 0 ? (
            <p className="text-sm text-gray-500">No return or exchange requests yet.</p>
          ) : (
            <div className="space-y-3">
              {returns.map((req) => (
                <div key={req.id} className="p-4 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">#{req.id} ({req.type}) — Order #{req.orderId}</span>
                      <span className="px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 font-bold">{req.status}</span>
                    </div>
                    <p className="text-gray-500">Customer: {req.user?.name} ({req.user?.email})</p>
                    <p className="text-gray-700"><strong>{req.reason}:</strong> {req.description}</p>
                    {req.resolution && <p className="text-emerald-700"><strong>Resolution:</strong> {req.resolution}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => updateReturn(req.id, 'APPROVED')}>Approve</Button>
                    <Button size="sm" variant="primary" onClick={() => updateReturn(req.id, 'COMPLETED')}>Complete</Button>
                    <Button size="sm" variant="danger" onClick={() => updateReturn(req.id, 'REJECTED')}>Reject</Button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === 'support' ? (
          tickets.length === 0 ? (
            <p className="text-sm text-gray-500">No support tickets yet.</p>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div key={t.id} className="p-4 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">Ticket #{t.id}: {t.subject}</span>
                      <span className="px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 font-bold">{t.status}</span>
                    </div>
                    <p className="text-gray-500">{t.name} ({t.email}) {t.orderRef ? `• Order #${t.orderRef}` : ''}</p>
                    <p className="text-gray-700">{t.message}</p>
                    {t.adminReply && <p className="text-emerald-700"><strong>Reply:</strong> {t.adminReply}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => updateTicket(t.id, 'IN_PROGRESS')}>In Progress</Button>
                    <Button size="sm" variant="primary" onClick={() => updateTicket(t.id, 'RESOLVED')}>Resolve &amp; Reply</Button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : subscribers.length === 0 ? (
          <p className="text-sm text-gray-500">No newsletter subscribers yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b text-gray-500 uppercase">
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Subscribed On</th>
                </tr>
              </thead>
              <tbody>
                {subscribers.map((s) => (
                  <tr key={s.id} className="border-b last:border-0">
                    <td className="py-2.5 pr-4 font-semibold text-gray-900">{s.email}</td>
                    <td className="py-2.5 pr-4">{s.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="py-2.5 text-gray-500">{new Date(s.createdAt).toLocaleDateString('en-BD')}</td>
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
