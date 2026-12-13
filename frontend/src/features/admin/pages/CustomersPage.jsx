// frontend/src/features/admin/pages/CustomersPage.jsx
// Regular retail customers directory with search, order history metrics, and status toggle.

import { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Mail,
  Phone,
  RotateCcw,
  Eye,
  MapPin,
  Package,
} from 'lucide-react';
import {
  getCustomers,
  getCustomerById,
  updateCustomerProfile,
  toggleUserStatus,
} from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Input from '../../../components/common/Input.jsx';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [feedback, setFeedback] = useState(null);

  // View/Edit Profile Modal state
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '', isActive: true });
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchCustomers = async (page = 1) => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await getCustomers({ search, status: statusFilter, page, limit: 10 });
      setCustomers(res.data.customers || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load customers' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers(1);
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchCustomers(1);
  };

  const handleToggleStatus = async (user) => {
    try {
      const res = await toggleUserStatus(user.id);
      setFeedback({ type: 'success', message: res.message });
      fetchCustomers(pagination.page);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Could not update user status' });
    }
  };

  const handleOpenCustomerDetail = async (cust) => {
    setDetailModalOpen(true);
    setDetailLoading(true);
    setSelectedCustomer(null);
    try {
      const res = await getCustomerById(cust.id);
      const data = res.data;
      setSelectedCustomer(data);
      setEditForm({
        name: data.name || '',
        email: data.email || '',
        phone: data.phone || '',
        isActive: data.isActive !== false,
      });
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load customer details' });
      setDetailModalOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSaveCustomerEdit = async (e) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    setSavingEdit(true);
    try {
      const res = await updateCustomerProfile(selectedCustomer.id, editForm);
      setFeedback({ type: 'success', message: res.message || 'Customer profile updated.' });
      setDetailModalOpen(false);
      fetchCustomers(pagination.page);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Could not update customer profile' });
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full mb-1">
            <Users size={13} /> Customer Management
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Retail Customer Accounts</h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Audit registered individual customers, order histories, and account activity.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => fetchCustomers(pagination.page)}
          className="gap-2 self-start sm:self-auto"
        >
          <RotateCcw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </Button>
      </div>

      {/* Global Feedback */}
      {feedback && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />
      )}

      {/* Filter and Search */}
      <div className="card p-4 bg-white border border-gray-100 shadow-sm rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {['ALL', 'ACTIVE', 'INACTIVE'].map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition ${
                statusFilter === tab
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab === 'ALL' ? 'All Customers' : tab.charAt(0) + tab.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-sm w-full">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search by name, email, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-9 py-2 text-xs w-full"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm" className="text-xs py-2">
            Search
          </Button>
        </form>
      </div>

      {/* Table */}
      <div className="card bg-white border border-gray-100 shadow-sm rounded-2xl overflow-hidden">
        {loading ? (
          <div className="py-20">
            <Loader message="Loading customers..." />
          </div>
        ) : customers.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <Users size={36} className="mx-auto text-gray-300 mb-2" />
            <p className="font-semibold text-gray-700">No customers found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gray-50/80 border-b border-gray-100 text-gray-400 text-[11px] uppercase font-bold tracking-wider">
                <tr>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Total Orders</th>
                  <th className="py-3 px-4">Joined Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Account Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50/60 transition">
                    <td className="py-3 px-4">
                      <div className="font-bold text-gray-900">{c.name}</div>
                      <div className="text-[11px] text-gray-400">Customer ID #{c.id}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-gray-800 flex items-center gap-1.5"><Mail size={12} /> {c.email}</div>
                      {c.phone && <div className="text-gray-400 flex items-center gap-1.5 text-xs"><Phone size={12} /> {c.phone}</div>}
                    </td>
                    <td className="py-3 px-4 font-bold text-gray-900">
                      {c.ordersCount || 0} orders
                    </td>
                    <td className="py-3 px-4 text-gray-500 text-xs">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={c.isActive ? 'active' : 'inactive'}
                        label={c.isActive ? 'Active' : 'Deactivated'}
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleOpenCustomerDetail(c)}
                          className="text-xs py-1 px-2.5 gap-1"
                        >
                          <Eye size={13} /> View / Edit
                        </Button>
                        <Button
                          variant={c.isActive ? 'secondary' : 'primary'}
                          size="sm"
                          onClick={() => handleToggleStatus(c)}
                          className={`text-xs py-1 px-3 font-semibold ${
                            c.isActive
                              ? 'text-red-700 hover:bg-red-50 border-red-200'
                              : 'bg-emerald-600 hover:bg-emerald-700'
                          }`}
                        >
                          {c.isActive ? 'Deactivate' : 'Activate Account'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>Page {pagination.page} of {pagination.totalPages}</span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchCustomers(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchCustomers(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Customer Profile View & Edit Modal */}
      <Modal
        isOpen={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={selectedCustomer ? `Customer Profile: ${selectedCustomer.name}` : 'Customer Profile'}
        size="lg"
      >
        {detailLoading || !selectedCustomer ? (
          <Loader message="Loading customer profile..." />
        ) : (
          <div className="space-y-5 text-xs sm:text-sm max-h-[75vh] overflow-y-auto pr-1">
            <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-xl border border-gray-200">
              {selectedCustomer.avatar ? (
                <img
                  src={selectedCustomer.avatar}
                  alt={selectedCustomer.name}
                  className="w-14 h-14 rounded-full object-cover border border-gray-300"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-black text-lg">
                  {(selectedCustomer.name || 'C').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-bold text-gray-900 text-base truncate">{selectedCustomer.name}</p>
                <p className="text-xs text-gray-500 truncate">{selectedCustomer.email}</p>
                <div className="flex flex-wrap gap-2 mt-1.5 text-[11px]">
                  <span className="bg-white border border-gray-200 px-2 py-0.5 rounded font-semibold">
                    Orders: {selectedCustomer._count?.orders || 0}
                  </span>
                  <span className="bg-white border border-gray-200 px-2 py-0.5 rounded font-semibold">
                    Reviews: {selectedCustomer._count?.reviews || 0}
                  </span>
                  <span className="bg-white border border-gray-200 px-2 py-0.5 rounded font-semibold">
                    Tickets: {selectedCustomer._count?.supportTickets || 0}
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveCustomerEdit} className="space-y-3 bg-white p-4 rounded-xl border border-gray-200">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">Edit Customer Information</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Full Name"
                  value={editForm.name}
                  onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
                <Input
                  label="Phone Number"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <Input
                label="Email Address"
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editForm.isActive}
                  onChange={(e) => setEditForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="rounded text-blue-600"
                />
                Account Active
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setDetailModalOpen(false)}>
                  Close
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={savingEdit}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>

            {selectedCustomer.addresses?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                  <MapPin size={13} /> Saved Addresses
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedCustomer.addresses.map((a) => (
                    <div key={a.id} className="p-3 rounded-lg border border-gray-200 bg-gray-50 text-xs">
                      <p className="font-bold text-gray-900">{a.fullName} {a.isDefault ? '(Default)' : ''}</p>
                      <p className="text-gray-600">{a.street}, {a.city}, {a.state} {a.postalCode}</p>
                      <p className="text-gray-500">{a.phone}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedCustomer.orders?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                  <Package size={13} /> Recent Orders
                </h4>
                <div className="divide-y divide-gray-100 border border-gray-200 rounded-lg overflow-hidden">
                  {selectedCustomer.orders.map((o) => (
                    <div key={o.id} className="px-3 py-2 flex items-center justify-between text-xs bg-white">
                      <span className="font-bold text-gray-900">#{o.id} · {o.orderType}</span>
                      <span className="text-gray-500">{o.status} / {o.deliveryStatus}</span>
                      <span className="font-bold text-primary-600">৳{Number(o.totalAmount).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
