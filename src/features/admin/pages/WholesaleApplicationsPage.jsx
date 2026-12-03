// frontend/src/features/admin/pages/WholesaleApplicationsPage.jsx
// Complete admin management page for reviewing, approving, and rejecting wholesale applications.

import { useState, useEffect } from 'react';
import {
  Building2,
  Search,
  CheckCircle2,
  Eye,
  Mail,
  Phone,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  getAdminApplications,
  approveApplication,
  rejectApplication,
} from '../../wholesale/services/wholesaleService.js';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Modal from '../../../components/common/Modal.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';

export default function WholesaleApplicationsPage() {
  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Modals state
  const [selectedApp, setSelectedApp] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState(null);

  const fetchApplications = async (page = 1) => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await getAdminApplications({
        status: statusFilter,
        search: searchQuery,
        page,
        limit: 10,
      });
      setApplications(res.data.applications || []);
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load wholesale applications',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications(1);
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchApplications(1);
  };

  const handleOpenDetail = (app) => {
    setSelectedApp(app);
    setIsDetailModalOpen(true);
  };

  const handleOpenApprove = (app) => {
    setSelectedApp(app);
    setIsApproveModalOpen(true);
  };

  const handleConfirmApprove = async () => {
    if (!selectedApp) return;
    setActionLoading(true);
    try {
      const res = await approveApplication(selectedApp.id);
      setIsApproveModalOpen(false);
      setIsDetailModalOpen(false);
      setFeedback({
        type: 'success',
        message: res.message || `Application for "${selectedApp.businessName}" was approved!`,
      });
      fetchApplications(pagination.page);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Could not approve application',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenReject = (app) => {
    setSelectedApp(app);
    setRejectionReason('');
    setRejectionError(null);
    setIsRejectModalOpen(true);
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectionReason.trim() || rejectionReason.trim().length < 5) {
      setRejectionError('Please provide a specific rejection reason (at least 5 characters).');
      return;
    }

    setActionLoading(true);
    try {
      const res = await rejectApplication(selectedApp.id, rejectionReason.trim());
      setIsRejectModalOpen(false);
      setIsDetailModalOpen(false);
      setFeedback({
        type: 'success',
        message: res.message || `Application for "${selectedApp.businessName}" rejected.`,
      });
      fetchApplications(pagination.page);
    } catch (err) {
      setRejectionError(err.response?.data?.message || 'Could not reject application');
    } finally {
      setActionLoading(false);
    }
  };

  // Status counters
  const countPending = applications.filter((a) => a.status === 'PENDING').length;
  const countApproved = applications.filter((a) => a.status === 'APPROVED').length;
  const countRejected = applications.filter((a) => a.status === 'REJECTED').length;

  return (
    <div className="space-y-6">
      {/* Top Banner & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full mb-2">
            <Building2 size={13} /> Wholesale B2B Administration
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">
            Wholesale Merchant Applications
          </h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Review commercial trade licenses, approve merchant privileges, and audit B2B requests.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => fetchApplications(pagination.page)}
          className="gap-2 self-start sm:self-auto"
        >
          <RotateCcw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh Records
        </Button>
      </div>

      {/* Global Feedback */}
      {feedback && (
        <Alert
          type={feedback.type}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}

      {/* Metric Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="card p-4 border border-gray-100 bg-white">
          <span className="text-xs font-semibold text-gray-400 block uppercase">Total Applications</span>
          <span className="text-2xl font-black text-gray-900 mt-1 block">{pagination.total}</span>
        </div>
        <div className="card p-4 border border-amber-100 bg-amber-50/40">
          <span className="text-xs font-semibold text-amber-700 block uppercase">Pending Review</span>
          <span className="text-2xl font-black text-amber-800 mt-1 block">{countPending}</span>
        </div>
        <div className="card p-4 border border-emerald-100 bg-emerald-50/40">
          <span className="text-xs font-semibold text-emerald-700 block uppercase">Approved Merchants</span>
          <span className="text-2xl font-black text-emerald-800 mt-1 block">{countApproved}</span>
        </div>
        <div className="card p-4 border border-red-100 bg-red-50/40">
          <span className="text-xs font-semibold text-red-700 block uppercase">Rejected</span>
          <span className="text-2xl font-black text-red-800 mt-1 block">{countRejected}</span>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="card p-4 bg-white border border-gray-100 shadow-sm rounded-2xl flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {[
            { id: 'ALL', label: 'All Records' },
            { id: 'PENDING', label: 'Pending' },
            { id: 'APPROVED', label: 'Approved' },
            { id: 'REJECTED', label: 'Rejected' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-md w-full">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search by business name, email, phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input pl-9 py-2 text-xs w-full"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm" className="shrink-0 text-xs py-2">
            Search
          </Button>
        </form>
      </div>

      {/* Applications Data Table */}
      <div className="card bg-white border border-gray-100 shadow-sm rounded-2xl overflow-hidden">
        {loading ? (
          <div className="py-16">
            <Loader message="Loading applications..." />
          </div>
        ) : applications.length === 0 ? (
          <div className="py-16 text-center text-gray-500">
            <Building2 size={36} className="mx-auto text-gray-300 mb-2" />
            <p className="font-semibold text-gray-700">No wholesale applications found</p>
            <p className="text-xs text-gray-400 mt-1">
              {searchQuery ? 'Try adjusting your search criteria' : 'Applications will appear here as customers apply'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-gray-50/80 border-b border-gray-100 text-gray-500 text-[11px] uppercase font-bold tracking-wider">
                <tr>
                  <th className="py-3 px-4">Entity / Business</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Business Type</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-gray-50/60 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-gray-900">{app.businessName}</div>
                      <div className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                        <Mail size={12} /> {app.businessEmail}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-gray-800">{app.contactPerson || app.user?.name}</div>
                      <div className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                        <Phone size={12} /> {app.phone}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-gray-600">
                      <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded font-medium">
                        {app.businessType}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-gray-500 text-xs">
                      {new Date(app.createdAt).toLocaleDateString()}
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          app.status === 'APPROVED' ? 'approved' : app.status === 'REJECTED' ? 'rejected' : 'pending'
                        }
                        label={app.status}
                      />
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleOpenDetail(app)}
                          title="View Details"
                          className="p-1.5 text-gray-500 hover:text-purple-600"
                        >
                          <Eye size={16} />
                        </Button>

                        {app.status === 'PENDING' && (
                          <>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleOpenApprove(app)}
                              className="text-xs py-1 px-2.5 text-emerald-700 hover:bg-emerald-50 border-emerald-200"
                            >
                              Approve
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenReject(app)}
                              className="text-xs py-1 px-2 text-red-600 hover:bg-red-50"
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>
              Showing Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page <= 1}
                onClick={() => fetchApplications(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchApplications(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ── Modal 1: Complete Application Details ──────────────────────── */}
      {selectedApp && (
        <Modal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          title={`Wholesale Application #${selectedApp.id}`}
          size="xl"
        >
          <div className="space-y-5 text-sm">
            {/* Header Status & Business Name */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-black text-gray-900">{selectedApp.businessName}</h3>
                <span className="text-xs text-gray-500">
                  Customer ID #{selectedApp.userId} · {selectedApp.user?.name} ({selectedApp.user?.email})
                </span>
              </div>
              <Badge
                variant={
                  selectedApp.status === 'APPROVED'
                    ? 'approved'
                    : selectedApp.status === 'REJECTED'
                    ? 'rejected'
                    : 'pending'
                }
                label={selectedApp.status}
              />
            </div>

            {/* Information Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="p-2.5 bg-gray-50 rounded-xl">
                <span className="text-[11px] font-bold text-gray-400 block uppercase">Contact Person</span>
                <span className="font-semibold text-gray-900">{selectedApp.contactPerson}</span>
              </div>
              <div className="p-2.5 bg-gray-50 rounded-xl">
                <span className="text-[11px] font-bold text-gray-400 block uppercase">Business Email</span>
                <span className="font-semibold text-gray-900">{selectedApp.businessEmail}</span>
              </div>
              <div className="p-2.5 bg-gray-50 rounded-xl">
                <span className="text-[11px] font-bold text-gray-400 block uppercase">Phone Number</span>
                <span className="font-semibold text-gray-900">{selectedApp.phone}</span>
              </div>
              <div className="p-2.5 bg-gray-50 rounded-xl">
                <span className="text-[11px] font-bold text-gray-400 block uppercase">Business Type</span>
                <span className="font-semibold text-gray-900">{selectedApp.businessType}</span>
              </div>
              <div className="p-2.5 bg-gray-50 rounded-xl">
                <span className="text-[11px] font-bold text-gray-400 block uppercase">Trade License</span>
                <span className="font-semibold text-gray-900">{selectedApp.tradeLicense || 'N/A'}</span>
              </div>
              <div className="p-2.5 bg-gray-50 rounded-xl">
                <span className="text-[11px] font-bold text-gray-400 block uppercase">TIN / Tax ID</span>
                <span className="font-semibold text-gray-900">{selectedApp.taxId || 'N/A'}</span>
              </div>
            </div>

            <div className="p-2.5 bg-gray-50 rounded-xl text-xs sm:text-sm">
              <span className="text-[11px] font-bold text-gray-400 block uppercase mb-0.5">Physical Address</span>
              <span className="text-gray-800">{selectedApp.businessAddress}</span>
            </div>

            {selectedApp.website && (
              <div className="p-2.5 bg-gray-50 rounded-xl text-xs sm:text-sm">
                <span className="text-[11px] font-bold text-gray-400 block uppercase mb-0.5">Website</span>
                <a
                  href={selectedApp.website}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary-600 hover:underline"
                >
                  {selectedApp.website}
                </a>
              </div>
            )}

            {selectedApp.description && (
              <div className="p-3 bg-gray-50 rounded-xl text-xs sm:text-sm">
                <span className="text-[11px] font-bold text-gray-400 block uppercase mb-1">
                  Business Description & Procurement Plans
                </span>
                <p className="text-gray-700 leading-relaxed">{selectedApp.description}</p>
              </div>
            )}

            {/* Rejection notice if already rejected */}
            {selectedApp.status === 'REJECTED' && selectedApp.rejectionReason && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900">
                <span className="font-bold block uppercase mb-0.5">Recorded Rejection Reason:</span>
                <p>{selectedApp.rejectionReason}</p>
              </div>
            )}

            {/* Audit review info */}
            <div className="pt-3 border-t border-gray-100 flex flex-wrap justify-between text-xs text-gray-400 gap-2">
              <span>Submitted: {new Date(selectedApp.createdAt).toLocaleString()}</span>
              {selectedApp.reviewedAt && (
                <span>
                  Reviewed: {new Date(selectedApp.reviewedAt).toLocaleString()}
                  {selectedApp.reviewedBy && ` by ${selectedApp.reviewedBy.name}`}
                </span>
              )}
            </div>

            {/* Bottom Actions for Pending */}
            {selectedApp.status === 'PENDING' && (
              <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setIsDetailModalOpen(false);
                    handleOpenReject(selectedApp);
                  }}
                  className="text-red-600 hover:bg-red-50"
                >
                  Reject Application
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setIsDetailModalOpen(false);
                    handleOpenApprove(selectedApp);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  Approve Application
                </Button>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* ── Modal 2: Confirm Approval ──────────────────────────────────── */}
      {selectedApp && (
        <Modal
          isOpen={isApproveModalOpen}
          onClose={() => setIsApproveModalOpen(false)}
          title="Approve Wholesale Merchant"
          size="md"
        >
          <div className="space-y-4">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
              <CheckCircle2 size={28} />
            </div>
            <div className="text-center">
              <h3 className="text-base font-bold text-gray-900">
                Approve "{selectedApp.businessName}"?
              </h3>
              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                This will automatically upgrade customer{' '}
                <span className="font-semibold text-gray-800">{selectedApp.user?.name}</span>'s account role to{' '}
                <span className="font-bold text-purple-700">WHOLESALE_CUSTOMER</span>. They will gain immediate access to factory bulk rates and wholesale lot ordering.
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsApproveModalOpen(false)}
                disabled={actionLoading}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmApprove}
                disabled={actionLoading}
                className="bg-emerald-600 hover:bg-emerald-700 font-bold"
              >
                {actionLoading ? 'Approving...' : 'Confirm Approval'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Modal 3: Reject Application With Reason ────────────────────── */}
      {selectedApp && (
        <Modal
          isOpen={isRejectModalOpen}
          onClose={() => setIsRejectModalOpen(false)}
          title="Reject Wholesale Application"
          size="md"
        >
          <form onSubmit={handleConfirmReject} className="space-y-4">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
              <ShieldAlert size={28} />
            </div>

            <div className="text-center">
              <h3 className="text-base font-bold text-gray-900">
                Reject Application for "{selectedApp.businessName}"
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Please provide an official reason. The applicant will see this explanation and may revise their application.
              </p>
            </div>

            <div>
              <label htmlFor="rejectionReason" className="label text-xs">
                Official Rejection Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                id="rejectionReason"
                rows={4}
                value={rejectionReason}
                onChange={(e) => {
                  setRejectionReason(e.target.value);
                  setRejectionError(null);
                }}
                placeholder="e.g. Trade license number could not be verified in city corporation records. Please attach updated municipal trade certificate."
                className={`input py-2 text-xs resize-none ${rejectionError ? 'border-red-500 ring-1 ring-red-500' : ''}`}
                required
              />
              {rejectionError && (
                <p className="text-xs text-red-600 mt-1">{rejectionError}</p>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsRejectModalOpen(false)}
                disabled={actionLoading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={actionLoading}
                className="bg-red-600 hover:bg-red-700 font-bold"
              >
                {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
