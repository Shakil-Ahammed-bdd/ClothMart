// frontend/src/features/admin/pages/WholesaleCustomersPage.jsx
// Directory of verified and approved Wholesale Merchants with trade credentials and order statistics.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Search,
  Mail,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { getWholesaleCustomers, toggleUserStatus, revokeWholesaleAccess } from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';

export default function WholesaleCustomersPage() {
  const [merchants, setMerchants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState(null);

  const fetchMerchants = async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await getWholesaleCustomers({ search });
      setMerchants(res.data.wholesaleCustomers || []);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Failed to load wholesale merchants' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMerchants();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchMerchants();
  };

  const handleToggleStatus = async (merchant) => {
    try {
      const res = await toggleUserStatus(merchant.id);
      setFeedback({ type: 'success', message: res.message });
      fetchMerchants();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Could not update merchant status' });
    }
  };

  const handleRevokeWholesale = async (merchant) => {
    const reason = window.prompt(
      `Revoke wholesale approval for ${merchant.businessName} (${merchant.email})?\nOptional reason:`,
      'Wholesale privileges revoked by administrator.'
    );
    if (reason === null) return;
    try {
      const res = await revokeWholesaleAccess(merchant.id, reason);
      setFeedback({ type: 'success', message: res.message });
      fetchMerchants();
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || 'Could not revoke wholesale access' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full mb-1">
            <Building2 size={13} /> B2B Partner Directory
          </div>
          <h1 className="text-2xl font-black text-gray-900 tracking-tight">Approved Wholesale Merchants</h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
            Directory of certified commercial partners with wholesale catalogue access.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link to="/admin/wholesale-applications">
            <Button variant="secondary" size="sm" className="gap-1.5 text-xs font-bold">
              Review New Applications →
            </Button>
          </Link>
          <Button variant="secondary" size="sm" onClick={fetchMerchants} className="gap-1.5 text-xs">
            <RotateCcw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </Button>
        </div>
      </div>

      {/* Global Feedback */}
      {feedback && (
        <Alert type={feedback.type} message={feedback.message} onClose={() => setFeedback(null)} />
      )}

      {/* Search Input */}
      <div className="card p-4 bg-white border border-gray-100 shadow-sm rounded-2xl">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 max-w-md w-full">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search by merchant name, business or phone..."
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

      {/* Merchants Grid */}
      {loading ? (
        <div className="py-20">
          <Loader message="Loading wholesale merchants..." />
        </div>
      ) : merchants.length === 0 ? (
        <div className="card p-16 bg-white text-center text-gray-400 rounded-2xl border border-gray-100">
          <Building2 size={36} className="mx-auto text-gray-300 mb-2" />
          <p className="font-semibold text-gray-700">No approved wholesale merchants found</p>
          <p className="text-xs text-gray-400 mt-1">
            Applications approved under Wholesale Applications will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {merchants.map((m) => (
            <div
              key={m.id}
              className="card p-6 bg-white border border-gray-100 shadow-sm rounded-3xl hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full inline-block mb-1">
                      {m.businessType || 'Wholesale Partner'}
                    </span>
                    <h3 className="text-lg font-black text-gray-900">{m.businessName}</h3>
                  </div>
                  <Badge
                    variant={m.isActive ? 'active' : 'inactive'}
                    label={m.isActive ? 'Active' : 'Suspended'}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-gray-50/80 p-3 rounded-2xl mb-4">
                  <div>
                    <span className="text-gray-400 font-semibold block text-[10px] uppercase">Contact Person</span>
                    <span className="font-bold text-gray-800">{m.name}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 font-semibold block text-[10px] uppercase">Phone</span>
                    <span className="font-bold text-gray-800">{m.phone}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 font-semibold block text-[10px] uppercase">Trade License</span>
                    <span className="font-bold text-gray-800">{m.tradeLicense || 'Not provided'}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 font-semibold block text-[10px] uppercase">TIN Number</span>
                    <span className="font-bold text-gray-800">{m.taxId || 'Not provided'}</span>
                  </div>
                </div>

                <div className="text-xs text-gray-600 flex items-start gap-2 mb-2">
                  <Mail size={14} className="shrink-0 text-gray-400 mt-0.5" />
                  <span>{m.email}</span>
                </div>

                {m.businessAddress && (
                  <div className="text-xs text-gray-600 flex items-start gap-2">
                    <MapPin size={14} className="shrink-0 text-gray-400 mt-0.5" />
                    <span className="line-clamp-1">{m.businessAddress}</span>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-gray-100 mt-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-lg">
                  {m.ordersCount || 0} Bulk Orders Placed
                </span>

                <div className="flex items-center gap-2">
                  <Button
                    variant={m.isActive ? 'secondary' : 'primary'}
                    size="sm"
                    onClick={() => handleToggleStatus(m)}
                    className={`text-xs py-1.5 px-3 font-semibold ${
                      m.isActive
                        ? 'text-amber-700 hover:bg-amber-50 border-amber-200'
                        : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {m.isActive ? 'Suspend' : 'Reactivate'}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleRevokeWholesale(m)}
                    className="text-xs py-1.5 px-3 font-semibold text-red-700 hover:bg-red-50 border-red-200"
                  >
                    Revoke Approval
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
