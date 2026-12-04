// frontend/src/components/common/NotificationDropdown.jsx
// Smart in-app notification bell and popover dropdown with auto-acknowledge on open.

import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Info,
  XCircle,
} from 'lucide-react';
import {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../../features/wholesale/services/wholesaleService.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function NotificationDropdown() {
  const { isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const dropdownRef = useRef(null);

  const fetchUnreadBadge = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await getNotifications({ unreadOnly: true });
      setUnreadCount(res.data?.unreadCount || 0);
    } catch {
      // Ignore background polling errors
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    fetchUnreadBadge();
    const timer = setInterval(fetchUnreadBadge, 30000);
    return () => clearInterval(timer);
  }, [isAuthenticated, fetchUnreadBadge]);

  const closeAndClearActive = useCallback(() => {
    setIsOpen(false);
    setNotifications([]);
    setError('');
  }, []);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        closeAndClearActive();
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, closeAndClearActive]);

  const handleToggleOpen = async () => {
    if (isOpen) {
      closeAndClearActive();
      return;
    }

    setIsOpen(true);
    setLoading(true);
    setError('');
    try {
      const res = await getNotifications({ unreadOnly: true });
      const activeUnread = res.data?.notifications || [];
      setNotifications(activeUnread);

      // Automatically acknowledge displayed notifications in DB & clear unread badge
      if (activeUnread.length > 0) {
        setUnreadCount(0);
        await markAllNotificationsRead();
      } else {
        setUnreadCount(0);
      }
    } catch {
      setError('Could not load notifications right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleNotificationClick = async (notif) => {
    // Remove from active list immediately and ensure it is marked read
    setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
    if (!notif.isRead) {
      try {
        await markNotificationRead(notif.id);
      } catch {
        // Ignore if already marked read on open
      }
    }
    closeAndClearActive();
    if (notif.link) {
      navigate(notif.link);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={handleToggleOpen}
        className="relative p-2 text-gray-600 hover:text-primary-600 hover:bg-gray-100 rounded-lg transition"
        title="Notifications"
        aria-label="View notifications"
      >
        <Bell size={21} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-600 text-white font-bold text-[10px] w-5 h-5 rounded-full flex items-center justify-center shadow-sm">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-gray-100 rounded-2xl shadow-2xl py-2 z-50 animate-slide-up">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100">
            <span className="font-bold text-gray-900 text-sm">Notifications</span>
            {notifications.length > 0 && (
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                {notifications.length} acknowledged
              </span>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gray-50">
            {loading ? (
              <div className="py-8 text-center text-gray-400 text-xs">
                Loading notifications...
              </div>
            ) : error ? (
              <div className="py-8 text-center text-red-500 text-xs px-4">
                {error}
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center text-gray-400 text-xs">
                <Bell size={24} className="mx-auto text-gray-300 mb-1.5" />
                No new notifications
              </div>
            ) : (
              notifications.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => handleNotificationClick(notif)}
                  className="w-full text-left p-3.5 transition flex items-start gap-3 hover:bg-gray-50/90 bg-primary-50/15"
                >
                  <div className="mt-0.5 shrink-0">
                    {notif.type === 'SUCCESS' || notif.type === 'WHOLESALE_APPROVED' ? (
                      <CheckCircle2 size={18} className="text-emerald-500" />
                    ) : notif.type === 'WARNING' ? (
                      <AlertTriangle size={18} className="text-amber-500" />
                    ) : notif.type === 'ERROR' || notif.type === 'WHOLESALE_REJECTED' ? (
                      <XCircle size={18} className="text-red-500" />
                    ) : (
                      <Info size={18} className="text-primary-600" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-bold text-gray-900 truncate">
                      {notif.title}
                    </h4>
                    <p className="text-xs text-gray-600 mt-0.5 line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>
                    <div className="flex items-center justify-between mt-1 text-[10px] text-gray-400">
                      <span>{new Date(notif.createdAt).toLocaleString()}</span>
                      {notif.link && (
                        <span className="text-primary-600 font-semibold">
                          View Details →
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {isAdmin && (
            <div className="px-4 pt-2 pb-1 border-t border-gray-100 text-center">
              <Link
                to="/admin/notifications"
                onClick={closeAndClearActive}
                className="text-xs font-semibold text-purple-700 hover:underline"
              >
                View Full Notification History →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
