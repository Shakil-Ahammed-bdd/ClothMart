// frontend/src/features/admin/pages/AdminManagementPage.jsx
// Complete Admin Management: list team members, create admin accounts, creator audit trail, self-deactivation safeguard.

import { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Plus,
  Mail,
  Phone,
  Calendar,
} from 'lucide-react';
import { getAdmins, createAdminUser, toggleAdminStatus } from '../services/adminService.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Input from '../../../components/common/Input.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';

export default function AdminManagementPage() {
  const { user: currentAdmin } = useAuth();
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Create Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
  });
  const [formErrors, setFormErrors] = useState({});

  const fetchAdminsList = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await getAdmins();
      setAdmins(res.data || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load administrators' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminsList();
  }, []);

  const handleOpenCreate = () => {
    setFormData({ name: '', email: '', password: '', phone: '' });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!formData.name.trim()) errs.name = 'Full name is required';
    if (!formData.email.trim()) errs.email = 'Email address is required';
    if (!formData.password || formData.password.length < 8) {
      errs.password = 'Password must be at least 8 characters long';
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setActionLoading(true);
    try {
      await createAdminUser(formData);
      setIsModalOpen(false);
      setFeedback({ type: 'success', message: `Administrator account for ${formData.name} created successfully.` });
      fetchAdminsList();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to create administrator' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (admin) => {
    if (admin.id === currentAdmin?.id) {
      setFeedback({ type: 'error', message: 'Security restriction: You cannot deactivate your own active admin account.' });
      return;
    }

    try {
      const res = await toggleAdminStatus(admin.id);
      setFeedback({ type: 'success', message: res.message });
      fetchAdminsList();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Could not update admin status' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full mb-1">
            <ShieldCheck size={13} /> Access Control
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">System Administrators</h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Manage administrative credentials, track audit creation trails, and safeguard system permissions.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenCreate}
          className="bg-purple-600 hover:bg-purple-700 text-xs font-bold gap-2 py-2.5 self-start sm:self-auto shadow-md"
        >
          <Plus size={16} /> Create Administrator
        </Button>
      </div>

      {/* Global Feedback */}
      {feedback && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />
      )}

      {/* Admin Cards Grid */}
      {loading ? (
        <div className="py-20">
          <Loader message="Loading admin credentials..." />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {admins.map((adm) => {
            const isSelf = adm.id === currentAdmin?.id;
            return (
              <div
                key={adm.id}
                className={`card p-6 bg-white border shadow-sm rounded-3xl transition flex flex-col justify-between ${
                  isSelf ? 'border-purple-300 ring-2 ring-purple-100' : 'border-gray-100'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-purple-600 text-white flex items-center justify-center font-black text-lg shadow-sm">
                        {adm.name?.charAt(0) || 'A'}
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900 text-base flex items-center gap-1.5">
                          {adm.name}
                          {isSelf && (
                            <span className="text-[10px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold">
                              You
                            </span>
                          )}
                        </h3>
                        <span className="text-xs text-gray-400 block">{adm.role}</span>
                      </div>
                    </div>
                    <Badge
                      variant={adm.isActive ? 'active' : 'inactive'}
                      label={adm.isActive ? 'Active' : 'Suspended'}
                    />
                  </div>

                  <div className="space-y-2 mt-4 text-xs text-gray-600">
                    <div className="flex items-center gap-2">
                      <Mail size={13} className="text-gray-400" />
                      <span>{adm.email}</span>
                    </div>
                    {adm.phone && (
                      <div className="flex items-center gap-2">
                        <Phone size={13} className="text-gray-400" />
                        <span>{adm.phone}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-gray-400">
                      <Calendar size={13} />
                      <span>Created: {new Date(adm.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  {adm.createdBy && (
                    <div className="mt-4 p-2.5 bg-gray-50 rounded-xl text-[11px] text-gray-500">
                      <span className="font-semibold block text-gray-400 uppercase text-[9px]">Creator Audit:</span>
                      Authorized by <span className="font-bold text-gray-700">{adm.createdBy.name}</span>
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-gray-100 mt-5 flex items-center justify-end">
                  {isSelf ? (
                    <span className="text-xs text-gray-400 italic font-medium">
                      Current Session Account
                    </span>
                  ) : (
                    <Button
                      variant={adm.isActive ? 'secondary' : 'primary'}
                      size="sm"
                      onClick={() => handleToggleStatus(adm)}
                      className={`text-xs py-1.5 px-3 font-semibold ${
                        adm.isActive
                          ? 'text-red-700 hover:bg-red-50 border-red-200'
                          : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      {adm.isActive ? 'Deactivate Access' : 'Reactivate Admin'}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Create Admin Modal ─────────────────────────────────────────── */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create System Administrator"
        size="md"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4 text-xs sm:text-sm">
          <Input
            label="Full Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. Asif Mahmud"
            error={formErrors.name}
            required
          />

          <Input
            label="Official Admin Email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="asif@clothmart.com.bd"
            error={formErrors.email}
            required
          />

          <Input
            label="Secure Password"
            type="password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            placeholder="Minimum 8 characters"
            error={formErrors.password}
            required
          />

          <Input
            label="Phone Number (Optional)"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            placeholder="017XXXXXXXX"
          />

          <div className="p-3 bg-purple-50 border border-purple-100 rounded-xl text-xs text-purple-900 leading-relaxed">
            <span className="font-bold block mb-0.5">Audit Trail Notice:</span>
            Your account ({currentAdmin?.name}) will be permanently recorded in the database as the authorized creator of this administrator account.
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsModalOpen(false)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={actionLoading}
              className="bg-purple-600 hover:bg-purple-700 font-bold"
            >
              {actionLoading ? 'Creating...' : 'Create Admin'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
