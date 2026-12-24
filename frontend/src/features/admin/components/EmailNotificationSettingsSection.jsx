// frontend/src/features/admin/components/EmailNotificationSettingsSection.jsx
// Admin Dashboard -> Settings -> Email Notification Settings.
// System-controlled Account & Security emails are locked ON; Order/Payment/Delivery emails are toggleable per event.

import { useState, useEffect } from 'react';
import {
  Mail,
  ShieldCheck,
  ShoppingBag,
  CreditCard,
  Truck,
  Save,
  Lock,
  Loader2,
  Ban,
} from 'lucide-react';
import api from '../../../services/api.js';
import Button from '../../../components/common/Button.jsx';

const SYSTEM_POLICIES = [
  { label: 'Welcome / Registration Email', detail: 'Sent once when a new account is created (never on normal login).', badge: 'System ON' },
  { label: 'Email Verification', detail: 'Secure verification email when email verification is required.', badge: 'System ON' },
  { label: 'Forgot Password OTP', detail: '6-digit expiring OTP with resend limits and rate limiting.', badge: 'System ON' },
  { label: 'Password Changed Security Alert', detail: 'Sent only after a successful password change with timestamp.', badge: 'System ON' },
  { label: 'New Device / Unusual Login Alert', detail: 'Sent on unseen browser/OS fingerprints (never based on IP alone).', badge: 'System ON' },
  { label: 'Normal Login', detail: 'No email sent during regular returning logins.', badge: 'No Email', muted: true },
  { label: 'Normal Logout', detail: 'No email sent when a customer logs out.', badge: 'No Email', muted: true },
];

const TRANSACTIONAL_GROUPS = [
  {
    title: 'Order Notifications',
    icon: ShoppingBag,
    items: [
      { key: 'orderConfirmation', label: 'New Order Confirmation', description: 'Sent when a customer places a Retail or Wholesale order.' },
      { key: 'orderConfirmed', label: 'Order Confirmed', description: 'Sent when an admin confirms a pending order.' },
      { key: 'orderProcessing', label: 'Order Processing', description: 'Sent when the order moves into packing & preparation.' },
      { key: 'orderCancelled', label: 'Order Cancelled', description: 'Sent when an order is cancelled by an admin.' },
    ],
  },
  {
    title: 'Payment Notifications',
    icon: CreditCard,
    items: [
      { key: 'paymentReceived', label: 'Payment Received', description: 'Sent when a payment is confirmed as received.' },
      { key: 'paymentFailed', label: 'Payment Failed', description: 'Sent when a payment attempt fails.' },
      { key: 'paymentRefunded', label: 'Payment Refunded', description: 'Sent when a refund is processed.' },
      { key: 'paymentStatusUpdated', label: 'Payment Status Updated', description: 'Sent on general payment status changes.' },
    ],
  },
  {
    title: 'Delivery Notifications',
    icon: Truck,
    items: [
      { key: 'orderShipped', label: 'Order Shipped', description: 'Sent when a parcel is dispatched to the courier.' },
      { key: 'outForDelivery', label: 'Out for Delivery', description: 'Sent when the courier is out for delivery.' },
      { key: 'deliveryCompleted', label: 'Delivery Completed', description: 'Sent when the order is marked delivered.' },
      { key: 'deliveryFailed', label: 'Delivery Failed', description: 'Sent when a delivery attempt could not be completed.' },
      { key: 'trackingUpdated', label: 'Tracking Information Updated', description: 'Sent when courier partner or tracking number changes.' },
    ],
  },
];

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-1 ${
        checked ? 'bg-gradient-to-r from-rose-600 to-pink-600' : 'bg-gray-300'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export default function EmailNotificationSettingsSection({ onFeedback }) {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    api
      .get('/admin/email-settings')
      .then((res) => {
        if (active && res.data?.data) {
          setSettings(res.data.data);
        }
      })
      .catch((err) => {
        if (active) setLoadError(err.response?.data?.message || 'Failed to load email notification settings.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleToggle = (key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!settings || saving) return;
    setSaving(true);
    try {
      const res = await api.put('/admin/email-settings', settings);
      if (res.data?.data) setSettings(res.data.data);
      onFeedback?.({
        type: 'success',
        message: 'Email notification settings saved. Changes take effect immediately and are recorded in Audit Logs.',
      });
    } catch (err) {
      onFeedback?.({
        type: 'error',
        message: err.response?.data?.message || 'Failed to save email notification settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card p-6 bg-white border border-gray-100 shadow-sm rounded-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Mail className="text-rose-600" size={18} />
          <div>
            <h2 className="text-base font-bold text-gray-900">Email Notification Settings</h2>
            <p className="text-[11px] text-gray-500">
              Control Order, Payment, and Delivery emails for both Retail and Wholesale orders.
            </p>
          </div>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full">
          DB-Driven · Live Policy
        </span>
      </div>

      {/* Section A: System-Controlled Account & Security Emails */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck size={15} className="text-amber-600" />
          <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
            Account &amp; Security Emails (System-Controlled)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SYSTEM_POLICIES.map((item) => (
            <div
              key={item.label}
              className="flex items-start justify-between gap-2 p-3 rounded-xl bg-gray-50 border border-gray-100"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                  {item.muted ? (
                    <Ban size={12} className="text-gray-400 shrink-0" />
                  ) : (
                    <Lock size={12} className="text-amber-600 shrink-0" />
                  )}
                  <span className="truncate">{item.label}</span>
                </p>
                <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">{item.detail}</p>
              </div>
              <span
                className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                  item.muted
                    ? 'bg-gray-200 text-gray-600'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {item.badge}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Section B: Admin-Controlled Transactional Emails */}
      <div className="space-y-5 pt-2 border-t border-gray-100">
        {loading ? (
          <div className="py-8 flex flex-col items-center justify-center gap-1.5" role="status" aria-label="Loading saved notification preferences">
            <span className="text-lg font-black tracking-tight animate-pulse select-none">
              <span className="text-[#EA6A1A]">Cloth</span>
              <span className="text-[#1E4F91]">Mart</span>
            </span>
            <span className="text-gray-400 text-xs">Loading saved notification preferences...</span>
          </div>
        ) : loadError ? (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {loadError}
          </div>
        ) : (
          <>
            {TRANSACTIONAL_GROUPS.map((group) => {
              const Icon = group.icon;
              return (
                <div key={group.title} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Icon size={15} className="text-rose-600" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">
                      {group.title}
                    </h3>
                  </div>
                  <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100 overflow-hidden">
                    {group.items.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-4 px-4 py-3 bg-white hover:bg-rose-50/30 transition"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900">{item.label}</p>
                          <p className="text-[11px] text-gray-500">{item.description}</p>
                        </div>
                        <Toggle
                          checked={Boolean(settings?.[item.key])}
                          onChange={(val) => handleToggle(item.key, val)}
                          label={item.label}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-[11px] text-gray-500">
                Disabling an email never blocks orders, payments, or delivery updates.
              </p>
              <Button
                type="button"
                variant="primary"
                onClick={handleSave}
                disabled={saving}
                className="bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 font-bold gap-1.5"
              >
                <Save size={15} /> {saving ? 'Saving...' : 'Save Email Settings'}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
