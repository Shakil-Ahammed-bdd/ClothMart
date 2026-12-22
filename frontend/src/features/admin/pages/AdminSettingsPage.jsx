// frontend/src/features/admin/pages/AdminSettingsPage.jsx
// Platform and Store configuration, admin profile management, and password update.

import { useState, useEffect } from 'react';
import {
  Settings,
  Store,
  Lock,
  User,
  Save,
} from 'lucide-react';
import {
  getStoreSettings,
  updateStoreSettings,
  updateAdminProfile,
  changeAdminPassword,
} from '../services/adminService.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import Button from '../../../components/common/Button.jsx';
import Input from '../../../components/common/Input.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';
import CourierSettingsSection from '../components/CourierSettingsSection.jsx';
import EmailNotificationSettingsSection from '../components/EmailNotificationSettingsSection.jsx';

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [savingStore, setSavingStore] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [feedback, setFeedback] = useState(null);

  // Store Settings Form
  const [storeForm, setStoreForm] = useState({
    storeName: '',
    supportEmail: '',
    supportPhone: '',
    officeAddress: '',
    currency: 'BDT (৳)',
    vatPercentage: 5,
    minWholesaleLotSize: 20,
    announcementEnabled: true,
    announcementText: '',
    deliveryChargeInsideDhaka: 60,
    deliveryChargeOutsideDhaka: 120,
    freeShippingThreshold: 1500,
    returnWindowDays: 7,
  });

  // Profile Form
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  });

  // Password Form
  const [passForm, setPassForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    getStoreSettings()
      .then((res) => {
        if (res.data) setStoreForm(res.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const handleSaveStore = async (e) => {
    e.preventDefault();
    setSavingStore(true);
    setFeedback(null);
    try {
      await updateStoreSettings(storeForm);
      setFeedback({ type: 'success', message: 'Platform store configuration saved successfully.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to save store settings' });
    } finally {
      setSavingStore(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    try {
      await updateAdminProfile(profileForm);
      setFeedback({ type: 'success', message: 'Admin profile updated successfully.' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to update profile' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (passForm.newPassword !== passForm.confirmPassword) {
      setFeedback({ type: 'error', message: 'New passwords do not match' });
      return;
    }
    setSavingPassword(true);
    try {
      await changeAdminPassword({
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword,
      });
      setFeedback({ type: 'success', message: 'Password changed successfully.' });
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to change password' });
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20">
        <Loader message="Loading settings..." />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Top Header */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full mb-1">
          <Settings size={13} /> Settings &amp; Configuration
        </div>
        <h1 className="text-2xl font-black text-gray-900 tracking-tight">Platform Configuration</h1>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
          Manage general platform properties, support contact records, and administrative security.
        </p>
      </div>

      {feedback && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />
      )}

      {/* 1. Storefront Information Form */}
      <div className="card p-6 bg-white border border-gray-100 shadow-sm rounded-3xl space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
          <Store className="text-purple-600" size={18} />
          <h2 className="text-base font-bold text-gray-900">Commerce Store Information</h2>
        </div>

        <form onSubmit={handleSaveStore} className="space-y-4 text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Store Platform Name"
              value={storeForm.storeName}
              onChange={(e) => setStoreForm({ ...storeForm, storeName: e.target.value })}
              required
            />
            <Input
              label="Official Support Email"
              type="email"
              value={storeForm.supportEmail}
              onChange={(e) => setStoreForm({ ...storeForm, supportEmail: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Customer Support Hotline"
              value={storeForm.supportPhone}
              onChange={(e) => setStoreForm({ ...storeForm, supportPhone: e.target.value })}
              required
            />
            <Input
              label="Default Currency Notation"
              value={storeForm.currency}
              onChange={(e) => setStoreForm({ ...storeForm, currency: e.target.value })}
              disabled
            />
          </div>

          <Input
            label="Corporate Physical Address (Bangladesh)"
            value={storeForm.officeAddress}
            onChange={(e) => setStoreForm({ ...storeForm, officeAddress: e.target.value })}
            required
          />

          <Input
            label="Promotional Announcement Bar Text"
            value={storeForm.announcementText || ''}
            onChange={(e) => setStoreForm({ ...storeForm, announcementText: e.target.value })}
            placeholder="Free Inside Dhaka Delivery on Retail Orders over ৳1,500"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Input
              label="Inside Dhaka (৳)"
              type="number"
              value={storeForm.deliveryChargeInsideDhaka ?? 60}
              onChange={(e) => setStoreForm({ ...storeForm, deliveryChargeInsideDhaka: Number(e.target.value) })}
            />
            <Input
              label="Outside Dhaka (৳)"
              type="number"
              value={storeForm.deliveryChargeOutsideDhaka ?? 120}
              onChange={(e) => setStoreForm({ ...storeForm, deliveryChargeOutsideDhaka: Number(e.target.value) })}
            />
            <Input
              label="Free Shipping Over (৳)"
              type="number"
              value={storeForm.freeShippingThreshold ?? 1500}
              onChange={(e) => setStoreForm({ ...storeForm, freeShippingThreshold: Number(e.target.value) })}
            />
            <Input
              label="Return Window (Days)"
              type="number"
              value={storeForm.returnWindowDays ?? 7}
              onChange={(e) => setStoreForm({ ...storeForm, returnWindowDays: Number(e.target.value) })}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="primary" disabled={savingStore} className="bg-purple-600 hover:bg-purple-700 font-bold gap-1.5">
              <Save size={15} /> {savingStore ? 'Saving...' : 'Save Store Settings'}
            </Button>
          </div>
        </form>
      </div>

      {/* 2. Courier Integration (Steadfast & Pathao) */}
      <CourierSettingsSection onFeedback={setFeedback} />

      {/* 3. Email Notification Settings (Admin-Controlled Policy) */}
      <EmailNotificationSettingsSection onFeedback={setFeedback} />

      {/* 3. Admin Profile Form */}
      <div className="card p-6 bg-white border border-gray-100 shadow-sm rounded-3xl space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
          <User className="text-purple-600" size={18} />
          <h2 className="text-base font-bold text-gray-900">Administrator Profile</h2>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4 text-xs sm:text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Display Name"
              value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
              required
            />
            <Input
              label="Contact Phone"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="secondary" disabled={savingProfile} className="font-bold">
              {savingProfile ? 'Updating...' : 'Update Profile'}
            </Button>
          </div>
        </form>
      </div>

      {/* 3. Password Security Form */}
      <div className="card p-6 bg-white border border-gray-100 shadow-sm rounded-3xl space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
          <Lock className="text-purple-600" size={18} />
          <h2 className="text-base font-bold text-gray-900">Change Admin Password</h2>
        </div>

        <form onSubmit={handleSavePassword} className="space-y-4 text-xs sm:text-sm">
          <Input
            label="Current Password"
            type="password"
            value={passForm.currentPassword}
            onChange={(e) => setPassForm({ ...passForm, currentPassword: e.target.value })}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="New Password"
              type="password"
              value={passForm.newPassword}
              onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })}
              required
            />
            <Input
              label="Confirm New Password"
              type="password"
              value={passForm.confirmPassword}
              onChange={(e) => setPassForm({ ...passForm, confirmPassword: e.target.value })}
              required
            />
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" variant="secondary" disabled={savingPassword} className="font-bold">
              {savingPassword ? 'Changing...' : 'Change Password'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
