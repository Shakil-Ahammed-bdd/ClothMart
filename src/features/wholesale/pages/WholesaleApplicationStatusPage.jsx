// frontend/src/features/wholesale/pages/WholesaleApplicationStatusPage.jsx
// Detailed application status tracking page for wholesale applicants.

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  RotateCcw,
  ShoppingBag,
  ArrowRight,
  User,
  Mail,
  Phone,
  MapPin,
  FileCheck2,
  FileText,
  Globe,
  Briefcase,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { getWholesaleStatus, getMyApplication } from '../services/wholesaleService.js';
import Button from '../../../components/common/Button.jsx';
import Badge from '../../../components/common/Badge.jsx';
import Loader from '../../../components/common/Loader.jsx';

export default function WholesaleApplicationStatusPage() {
  const { user, refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusData, setStatusData] = useState(null);
  const [application, setApplication] = useState(null);
  const [error, setError] = useState(null);

  const fetchStatus = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const statusRes = await getWholesaleStatus();
      setStatusData(statusRes.data);

      if (statusRes.data?.status === 'APPROVED' && user?.role !== 'WHOLESALE_CUSTOMER' && user?.role !== 'ADMIN') {
        await refreshUser();
      }

      if (statusRes.data?.status !== 'NOT_APPLIED') {
        try {
          const appRes = await getMyApplication();
          setApplication(appRes.data);
        } catch {
          // If my-application 404s, use summary in statusRes
          setApplication(statusRes.data?.application || null);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not fetch your wholesale application status.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader size="lg" message="Loading your wholesale application status..." />
      </div>
    );
  }

  const status = statusData?.status || 'NOT_APPLIED';

  return (
    <div className="bg-gray-50/60 py-12 min-h-[calc(100vh-4rem)]">
      <div className="container-page max-w-3xl">
        {/* Header & Refresh */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary-600 bg-primary-50 px-3 py-1 rounded-full mb-2">
              <Building2 size={14} /> Wholesale Portal
            </div>
            <h1 className="text-3xl font-black text-gray-900 tracking-tight">
              Application Status
            </h1>
            <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
              Real-time review updates for your ClothMart B2B Merchant account.
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => fetchStatus(true)}
            disabled={refreshing}
            className="self-start sm:self-auto gap-2"
          >
            <RotateCcw size={14} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? 'Refreshing...' : 'Refresh Status'}
          </Button>
        </div>

        {/* Status Highlights Card */}
        {status === 'NOT_APPLIED' && (
          <div className="card p-8 text-center bg-white border border-gray-200 shadow-sm rounded-3xl mb-8">
            <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <HelpCircle size={32} />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              No Application on File
            </h2>
            <p className="text-gray-600 text-sm max-w-md mx-auto mb-6">
              You haven't submitted a wholesale merchant account application yet. Apply now to get factory-direct wholesale prices and bulk pack quantities.
            </p>
            <Link to="/wholesale/apply">
              <Button variant="primary" className="px-8 py-3 font-bold gap-2">
                Submit Wholesale Application <ArrowRight size={16} />
              </Button>
            </Link>
          </div>
        )}

        {status === 'PENDING' && (
          <div className="card p-6 sm:p-8 bg-amber-50/50 border border-amber-200 shadow-sm rounded-3xl mb-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-14 h-14 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center shrink-0">
                <Clock size={30} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-full">
                    Status: Under Review
                  </span>
                  <span className="text-xs text-gray-400">
                    Submitted: {new Date(application?.createdAt || Date.now()).toLocaleDateString()}
                  </span>
                </div>
                <h2 className="text-xl font-black text-gray-900">
                  Your Wholesale Application is Being Processed
                </h2>
                <p className="text-gray-600 text-sm mt-1 leading-relaxed">
                  Our operations team is currently verifying your business credentials and trade records. Review is typically completed within 24 to 48 business hours.
                </p>
              </div>
            </div>
          </div>
        )}

        {status === 'APPROVED' && (
          <div className="card p-6 sm:p-8 bg-emerald-50/50 border border-emerald-200 shadow-sm rounded-3xl mb-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0">
                <CheckCircle2 size={30} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                    Status: Approved & Active
                  </span>
                  {application?.reviewedAt && (
                    <span className="text-xs text-gray-400">
                      Approved: {new Date(application.reviewedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-black text-gray-900">
                  Wholesale Merchant Privileges Activated!
                </h2>
                <p className="text-gray-600 text-sm mt-1 leading-relaxed">
                  Congratulations! Your wholesale partnership is verified. You now have full access to wholesale lot purchasing with factory pricing and MOQ ordering.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link to="/shop/wholesale">
                    <Button variant="primary" size="sm" className="gap-2 font-bold shadow-sm">
                      <ShoppingBag size={16} /> Enter Wholesale Portal
                    </Button>
                  </Link>
                  <Link to="/wholesale/dashboard">
                    <Button variant="secondary" size="sm">
                      Wholesale Dashboard
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {status === 'REJECTED' && (
          <div className="card p-6 sm:p-8 bg-red-50/50 border border-red-200 shadow-sm rounded-3xl mb-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-14 h-14 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center shrink-0">
                <XCircle size={30} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-red-700 bg-red-100 px-2.5 py-0.5 rounded-full">
                    Status: Not Approved
                  </span>
                  {application?.reviewedAt && (
                    <span className="text-xs text-gray-400">
                      Reviewed: {new Date(application.reviewedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-black text-gray-900">
                  Application Requires Revision
                </h2>
                <div className="mt-3 p-3.5 bg-red-100/80 rounded-xl border border-red-200 text-red-900 text-sm">
                  <div className="flex items-center gap-1.5 font-bold text-xs uppercase tracking-wide text-red-800 mb-1">
                    <AlertTriangle size={14} /> Reason From Admin Team:
                  </div>
                  <p className="font-medium">
                    "{application?.rejectionReason || 'Business information could not be verified'}"
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Link to="/wholesale/apply">
                    <Button variant="primary" size="sm" className="gap-2 font-bold shadow-sm">
                      <RotateCcw size={15} /> Edit & Resubmit Application
                    </Button>
                  </Link>
                  <Link to="/shop/retail">
                    <Button variant="secondary" size="sm">
                      Shop Retail Meanwhile
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Application Details Summary */}
        {application && (
          <div className="card p-6 sm:p-8 bg-white border border-gray-100 shadow-md rounded-3xl space-y-6">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">
                  Submitted Entity Record
                </h3>
                <p className="text-xs text-gray-400">
                  Application ID #{application.id || 'N/A'}
                </p>
              </div>
              <Badge
                variant={
                  status === 'APPROVED' ? 'approved' : status === 'REJECTED' ? 'rejected' : 'pending'
                }
                label={status}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                <Building2 className="text-gray-400 mt-0.5 shrink-0" size={18} />
                <div>
                  <span className="text-xs font-semibold text-gray-500 block">Business Name</span>
                  <span className="font-bold text-gray-900">{application.businessName}</span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                <Briefcase className="text-gray-400 mt-0.5 shrink-0" size={18} />
                <div>
                  <span className="text-xs font-semibold text-gray-500 block">Business Type</span>
                  <span className="font-medium text-gray-900">{application.businessType}</span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                <User className="text-gray-400 mt-0.5 shrink-0" size={18} />
                <div>
                  <span className="text-xs font-semibold text-gray-500 block">Contact Person</span>
                  <span className="font-medium text-gray-900">{application.contactPerson || user?.name}</span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                <Mail className="text-gray-400 mt-0.5 shrink-0" size={18} />
                <div>
                  <span className="text-xs font-semibold text-gray-500 block">Business Email</span>
                  <span className="font-medium text-gray-900">{application.businessEmail || user?.email}</span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                <Phone className="text-gray-400 mt-0.5 shrink-0" size={18} />
                <div>
                  <span className="text-xs font-semibold text-gray-500 block">Phone</span>
                  <span className="font-medium text-gray-900">{application.phone}</span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                <MapPin className="text-gray-400 mt-0.5 shrink-0" size={18} />
                <div>
                  <span className="text-xs font-semibold text-gray-500 block">Physical Address</span>
                  <span className="font-medium text-gray-900">{application.businessAddress}</span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                <FileCheck2 className="text-gray-400 mt-0.5 shrink-0" size={18} />
                <div>
                  <span className="text-xs font-semibold text-gray-500 block">Trade License</span>
                  <span className="font-medium text-gray-900">{application.tradeLicense || 'Not provided'}</span>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl">
                <FileText className="text-gray-400 mt-0.5 shrink-0" size={18} />
                <div>
                  <span className="text-xs font-semibold text-gray-500 block">TIN / Tax ID</span>
                  <span className="font-medium text-gray-900">{application.taxId || 'Not provided'}</span>
                </div>
              </div>
            </div>

            {application.website && (
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl text-sm">
                <Globe className="text-gray-400 shrink-0" size={18} />
                <div className="flex-1">
                  <span className="text-xs font-semibold text-gray-500 block">Web / Social URL</span>
                  <a
                    href={application.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-primary-600 hover:underline font-medium text-xs sm:text-sm"
                  >
                    {application.website}
                  </a>
                </div>
              </div>
            )}

            {application.description && (
              <div className="p-4 bg-gray-50 rounded-xl text-sm">
                <span className="text-xs font-semibold text-gray-500 block mb-1">
                  Business Description & Operations
                </span>
                <p className="text-gray-700 text-xs sm:text-sm leading-relaxed">
                  {application.description}
                </p>
              </div>
            )}

            {/* Audit Trail */}
            <div className="border-t border-gray-100 pt-4 flex flex-wrap items-center justify-between text-xs text-gray-400 gap-2">
              <span>Submitted: {new Date(application.createdAt).toLocaleString()}</span>
              {application.reviewedAt && (
                <span>
                  Last Reviewed: {new Date(application.reviewedAt).toLocaleString()}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
