// frontend/src/pages/public/ContactSupportPage.jsx
import { useState, useEffect } from 'react';
import { Phone, Mail, MapPin, Send, CheckCircle2, AlertCircle, MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import * as storefrontService from '../../services/storefrontService.js';
import Button from '../../components/common/Button.jsx';

export default function ContactSupportPage() {
  const { user, isAuthenticated } = useAuth();
  const [config, setConfig] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    subject: '',
    orderRef: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    storefrontService.getStorefrontConfig().then((r) => setConfig(r.data)).catch(() => {});
    if (isAuthenticated) {
      storefrontService.getMySupportTickets().then((r) => setTickets(r.data?.tickets || [])).catch(() => {});
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || '',
      }));
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSuccess('');
    try {
      setSubmitting(true);
      const res = await storefrontService.createSupportTicket(form);
      setSuccess(`Support ticket #${res.data?.ticket?.id} submitted! Our team will respond shortly.`);
      setForm((prev) => ({ ...prev, subject: '', orderRef: '', message: '' }));
      if (isAuthenticated) {
        const list = await storefrontService.getMySupportTickets();
        setTickets(list.data?.tickets || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit support ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen py-10">
      <div className="container-page max-w-5xl space-y-8">
        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">Contact & Customer Support</h1>
          <p className="text-sm text-gray-500 mt-1">Have a question about an order, sizing, or wholesale partnership? Send us a message.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="card p-6 space-y-4">
            <h2 className="text-base font-bold text-gray-900">ClothMart Support Desk</h2>
            <div className="space-y-3 text-xs text-gray-600">
              <p className="flex items-start gap-2.5"><MapPin size={16} className="text-primary-600 shrink-0" /> {config?.officeAddress || 'Dhaka, Bangladesh'}</p>
              <p className="flex items-center gap-2.5"><Phone size={16} className="text-primary-600 shrink-0" /> {config?.supportPhone || '+880 1700-112233'}</p>
              <p className="flex items-center gap-2.5"><Mail size={16} className="text-primary-600 shrink-0" /> <a href={`mailto:${config?.supportEmail || 'clothmartshopping@gmail.com'}`} className="hover:text-primary-600 transition-colors">{config?.supportEmail || 'clothmartshopping@gmail.com'}</a></p>
            </div>
            <div className="p-3.5 rounded-xl bg-primary-50 text-primary-900 text-xs">
              <strong>Support Hours:</strong> Saturday – Thursday, 10:00 AM – 8:00 PM (BST)
            </div>
          </div>

          <form onSubmit={handleSubmit} className="lg:col-span-2 card p-6 space-y-4">
            <h2 className="text-base font-bold text-gray-900">Create a Support Ticket</h2>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Your Name *</label>
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div>
                <label className="label">Email *</label>
                <input type="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div>
                <label className="label">Phone</label>
                <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="017XXXXXXXX" />
              </div>
              <div>
                <label className="label">Order # (Optional)</label>
                <input className="input" value={form.orderRef} onChange={(e) => setForm({ ...form, orderRef: e.target.value })} placeholder="e.g. 94" />
              </div>
            </div>
            <div>
              <label className="label">Subject *</label>
              <input className="input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required placeholder="How can we help?" />
            </div>
            <div>
              <label className="label">Message *</label>
              <textarea rows={4} className="input" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required placeholder="Describe your question or issue..." />
            </div>
            <Button type="submit" variant="primary" disabled={submitting}>
              <Send size={15} /> {submitting ? 'Submitting...' : 'Submit Ticket'}
            </Button>
          </form>
        </div>

        {isAuthenticated && tickets.length > 0 && (
          <div className="card p-6">
            <h2 className="text-base font-bold text-gray-900 mb-4 flex items-center gap-2">
              <MessageSquare size={18} className="text-primary-600" /> My Support Tickets
            </h2>
            <div className="space-y-3">
              {tickets.map((t) => (
                <div key={t.id} className="p-4 rounded-xl border border-gray-200 bg-gray-50 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gray-900">#{t.id} — {t.subject}</span>
                    <span className="px-2 py-0.5 rounded-full font-bold bg-primary-50 text-primary-700">{t.status}</span>
                  </div>
                  <p className="text-gray-600">{t.message}</p>
                  {t.adminReply && (
                    <div className="mt-2 p-2.5 rounded-lg bg-white border border-emerald-200 text-emerald-900">
                      <strong>Support Reply:</strong> {t.adminReply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
