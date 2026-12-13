// frontend/src/features/admin/pages/AdminNotificationsPage.jsx
// Full notifications archive and manager for administrative alerts.

import { useState, useEffect } from 'react';
import { Bell, CheckCircle2, AlertTriangle, Info, XCircle, Check, RotateCcw } from 'lucide-react';
import { getNotifications, markNotificationRead, markAllNotificationsRead } from '../../wholesale/services/wholesaleService.js';
import Button from '../../../components/common/Button.jsx';
import Loader from '../../../components/common/Loader.jsx';

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchNotifs = async () => {
    setLoading(true);
    try {
      const res = await getNotifications();
      setNotifications(res.data.notifications || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifs();
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full mb-1">
            <Bell size={13} /> Activity Feed
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">System Notifications</h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Real-time logs for merchant applications, user registrations, and order updates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleMarkAllRead} className="gap-1.5 text-xs">
            <Check size={14} /> Mark All Read
          </Button>
          <Button variant="secondary" size="sm" onClick={fetchNotifs} className="text-xs">
            <RotateCcw size={14} />
          </Button>
        </div>
      </div>

      <div className="card bg-white border border-gray-100 shadow-sm rounded-3xl overflow-hidden divide-y divide-gray-100">
        {loading ? (
          <div className="py-20">
            <Loader message="Loading notification history..." />
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <Bell size={36} className="mx-auto text-gray-300 mb-2" />
            <p className="font-semibold text-gray-700">No notifications to display</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex items-start gap-4 transition hover:bg-gray-50/60 ${
                !n.isRead ? 'bg-purple-50/20' : ''
              }`}
            >
              <div className="p-2 rounded-xl bg-gray-50 shrink-0 mt-0.5">
                {n.type === 'SUCCESS' ? (
                  <CheckCircle2 size={20} className="text-emerald-500" />
                ) : n.type === 'WARNING' ? (
                  <AlertTriangle size={20} className="text-amber-500" />
                ) : n.type === 'ERROR' ? (
                  <XCircle size={20} className="text-red-500" />
                ) : (
                  <Info size={20} className="text-purple-600" />
                )}
              </div>

              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-900 text-sm">{n.title}</h3>
                  <span className="text-xs text-gray-400">{new Date(n.createdAt).toLocaleDateString()}</span>
                </div>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">{n.message}</p>
              </div>

              {!n.isRead && (
                <button
                  onClick={() => handleMarkRead(n.id)}
                  className="text-xs text-purple-700 font-bold hover:underline shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
