// frontend/src/features/wholesale/pages/WholesaleApplyPage.jsx
// Dedicated wholesale merchant account application page with validation and state detection.

import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Building2,
  User,
  Mail,
  Phone,
  MapPin,
  FileText,
  FileCheck2,
  Globe,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import {
  getWholesaleStatus,
  getMyApplication,
  submitWholesaleApplication,
} from '../services/wholesaleService.js';
import Button from '../../../components/common/Button.jsx';
import Input from '../../../components/common/Input.jsx';
import Alert from '../../../components/common/Alert.jsx';
import Loader from '../../../components/common/Loader.jsx';

const BUSINESS_TYPES = [
  'Retailer (Physical Clothing Store)',
  'Boutique Store',
  'Distributor / Wholesaler',
  'Online Clothing Brand (Facebook / E-commerce)',
  'Garment Exporter / Buying House',
  'Institutional Buyer / Uniform Supplier',
  'Other',
];

export default function WholesaleApplyPage() {
  const { user, isAuthenticated, isWholesale, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [existingStatus, setExistingStatus] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [formData, setFormData] = useState({
    businessName: '',
    contactPerson: user?.name || '',
    businessEmail: user?.email || '',
    phone: user?.phone || '',
    businessAddress: '',
    businessType: 'Retailer (Physical Clothing Store)',
    description: '',
    tradeLicense: '',
    taxId: '',
    website: '',
  });

  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    const checkExisting = async () => {
      try {
        const res = await getWholesaleStatus();
        setExistingStatus(res.data);

        // If previously applied or rejected, prefill with previous application info
        if (res.data?.status === 'REJECTED' || res.data?.status === 'PENDING') {
          try {
            const appRes = await getMyApplication();
            if (appRes.data) {
              setFormData((prev) => ({
                ...prev,
                businessName: appRes.data.businessName || prev.businessName,
                contactPerson: appRes.data.contactPerson || prev.contactPerson,
                businessEmail: appRes.data.businessEmail || prev.businessEmail,
                phone: appRes.data.phone || prev.phone,
                businessAddress: appRes.data.businessAddress || prev.businessAddress,
                businessType: appRes.data.businessType || prev.businessType,
                description: appRes.data.description || prev.description,
                tradeLicense: appRes.data.tradeLicense || prev.tradeLicense,
                taxId: appRes.data.taxId || prev.taxId,
                website: appRes.data.website || prev.website,
              }));
            }
          } catch {
            // No saved detailed application found
          }
        }
      } catch (err) {
        console.error('Error fetching wholesale status:', err);
      } finally {
        setLoading(false);
      }
    };

    checkExisting();
  }, [isAuthenticated, user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
    setError(null);
  };

  const validate = () => {
    const errs = {};
    if (!formData.businessName?.trim()) errs.businessName = 'Business name is required';
    if (!formData.contactPerson?.trim()) errs.contactPerson = 'Contact person name is required';
    if (!formData.businessEmail?.trim()) {
      errs.businessEmail = 'Business email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.businessEmail)) {
      errs.businessEmail = 'Please provide a valid email address';
    }
    if (!formData.phone?.trim()) {
      errs.phone = 'Phone number is required';
    } else if (!/^(\+880|0)?1[3-9]\d{8}$/.test(formData.phone)) {
      errs.phone = 'Please provide a valid Bangladeshi phone number (e.g. 017XXXXXXXX)';
    }
    if (!formData.businessAddress?.trim()) errs.businessAddress = 'Business address is required';
    if (!formData.businessType) errs.businessType = 'Please select a business type';
    if (!formData.description?.trim() || formData.description.trim().length < 10) {
      errs.description = 'Please provide at least 10 characters describing your business operations';
    }
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await submitWholesaleApplication(formData);
      setSuccess('Your wholesale merchant application has been submitted successfully!');
      setTimeout(() => {
        navigate('/wholesale/application-status');
      }, 1500);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Failed to submit application. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader size="lg" message="Checking wholesale account eligibility..." />
      </div>
    );
  }

  // Guest view
  if (!isAuthenticated) {
    return (
      <div className="container-page py-16 max-w-2xl text-center">
        <div className="card p-8 sm:p-12 shadow-xl border border-gray-100">
          <div className="w-16 h-16 bg-primary-50 text-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm">
            <Building2 size={32} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-3">
            Apply for Wholesale Merchant Account
          </h1>
          <p className="text-gray-600 mb-8 max-w-md mx-auto text-sm leading-relaxed">
            Wholesale pricing and bulk lot ordering are reserved for registered commercial partners. Please sign in to your regular customer account to begin the application.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/login" state={{ from: '/wholesale/apply' }}>
              <Button variant="primary" className="w-full sm:w-auto px-8 py-3">
                Sign In to Apply
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="secondary" className="w-full sm:w-auto px-8 py-3">
                Create Customer Account
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Already approved / Wholesale Customer
  if (isWholesale || existingStatus?.status === 'APPROVED') {
    return (
      <div className="container-page py-16 max-w-2xl text-center">
        <div className="card p-8 sm:p-12 shadow-xl border border-emerald-100 bg-emerald-50/20">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm">
            <CheckCircle2 size={32} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-3">
            Wholesale Account Active
          </h1>
          <p className="text-gray-600 mb-8 max-w-md mx-auto text-sm leading-relaxed">
            Your merchant account is already approved! You have full access to wholesale lot purchasing, volume discounts, and MOQ ordering.
          </p>
          <div className="flex justify-center gap-4">
            <Link to="/shop/wholesale">
              <Button variant="primary" className="px-8 py-3 gap-2">
                Browse Wholesale Store <ArrowRight size={16} />
              </Button>
            </Link>
            <Link to="/wholesale/application-status">
              <Button variant="secondary" className="px-6 py-3">
                View Account Details
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Application Pending Review
  if (existingStatus?.status === 'PENDING') {
    return (
      <div className="container-page py-16 max-w-2xl text-center">
        <div className="card p-8 sm:p-12 shadow-xl border border-amber-100 bg-amber-50/20">
          <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm">
            <Clock size={32} />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-3">
            Application Under Review
          </h1>
          <p className="text-gray-600 mb-8 max-w-md mx-auto text-sm leading-relaxed">
            You already have a pending wholesale application under active review by our admin team. We will verify your trade license and contact details shortly.
          </p>
          <div className="flex justify-center gap-4">
            <Link to="/wholesale/application-status">
              <Button variant="primary" className="px-8 py-3 gap-2">
                Check Status Live <ArrowRight size={16} />
              </Button>
            </Link>
            <Link to="/shop/retail">
              <Button variant="secondary" className="px-6 py-3">
                Continue Retail Shopping
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50/60 py-12">
      <div className="container-page max-w-3xl">
        {/* Header Breadcrumb & Title */}
        <div className="mb-8 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary-600 bg-primary-50 px-3 py-1 rounded-full mb-3">
            <Building2 size={14} /> B2B Partner Program
          </div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">
            Wholesale Merchant Application
          </h1>
          <p className="text-gray-600 text-sm mt-1">
            Apply for a verified wholesale account to unlock factory-direct wholesale lots, bulk volume pricing, and priority logistics across Bangladesh.
          </p>
        </div>

        {/* Rejection Notice Banner if resubmitting */}
        {existingStatus?.status === 'REJECTED' && (
          <div className="card p-5 bg-red-50 border border-red-200 mb-8 rounded-2xl">
            <div className="flex items-start gap-3">
              <AlertCircle className="text-red-600 shrink-0 mt-0.5" size={20} />
              <div>
                <h3 className="text-sm font-bold text-red-900">
                  Previous Application Not Approved
                </h3>
                <p className="text-xs text-red-700 mt-1">
                  Reason provided by Admin:{' '}
                  <span className="font-semibold">
                    "{existingStatus?.application?.rejectionReason || 'Business information incomplete'}"
                  </span>
                </p>
                <p className="text-xs text-red-600 mt-2">
                  Please update your information below with correct trade credentials and submit for re-evaluation.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Global Feedback */}
        {error && (
          <Alert
            type="error"
            title="Application Error"
            message={error}
            className="mb-6"
            onClose={() => setError(null)}
          />
        )}
        {success && (
          <Alert
            type="success"
            title="Success"
            message={success}
            className="mb-6"
          />
        )}

        {/* Main Application Form */}
        <form onSubmit={handleSubmit} className="card p-6 sm:p-10 shadow-lg border border-gray-100 rounded-3xl space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-base font-bold text-gray-900">1. Commercial Entity Details</h2>
            <p className="text-xs text-gray-500">Provide official details of your enterprise or retail store.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Input
              label="Business / Enterprise Name"
              name="businessName"
              placeholder="e.g. Dhaka Fashion Mart Ltd."
              value={formData.businessName}
              onChange={handleChange}
              error={formErrors.businessName}
              icon={<Building2 size={18} />}
              required
            />

            <div>
              <label htmlFor="businessType" className="label">
                Business Type <span className="text-red-500 ml-0.5">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-gray-400">
                  <Briefcase size={18} />
                </div>
                <select
                  id="businessType"
                  name="businessType"
                  value={formData.businessType}
                  onChange={handleChange}
                  className="input pl-10 cursor-pointer"
                  required
                >
                  {BUSINESS_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              {formErrors.businessType && (
                <p className="text-xs text-red-600 mt-1">{formErrors.businessType}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Input
              label="Owner / Contact Person Name"
              name="contactPerson"
              placeholder="Full name of owner or authorized manager"
              value={formData.contactPerson}
              onChange={handleChange}
              error={formErrors.contactPerson}
              icon={<User size={18} />}
              required
            />

            <Input
              label="Official Business Email"
              name="businessEmail"
              type="email"
              placeholder="merchant@yourbrand.com"
              value={formData.businessEmail}
              onChange={handleChange}
              error={formErrors.businessEmail}
              icon={<Mail size={18} />}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Input
              label="Contact Phone Number"
              name="phone"
              placeholder="017XXXXXXXX"
              value={formData.phone}
              onChange={handleChange}
              error={formErrors.phone}
              icon={<Phone size={18} />}
              required
            />

            <Input
              label="Website or Social Page (Optional)"
              name="website"
              placeholder="https://facebook.com/yourpage"
              value={formData.website}
              onChange={handleChange}
              error={formErrors.website}
              icon={<Globe size={18} />}
            />
          </div>

          <Input
            label="Business / Warehouse Physical Address"
            name="businessAddress"
            placeholder="Shop/Holding #, Road, Area, Thana, District (e.g. Shop 42, Gausia Market, Dhaka)"
            value={formData.businessAddress}
            onChange={handleChange}
            error={formErrors.businessAddress}
            icon={<MapPin size={18} />}
            required
          />

          <div className="border-t border-gray-100 pt-6">
            <div className="border-b border-gray-100 pb-4 mb-5">
              <h2 className="text-base font-bold text-gray-900">2. Trade Credentials & Verification</h2>
              <p className="text-xs text-gray-500">Accelerate approval by providing verified trade records.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Input
                label="Trade License Number (If applicable)"
                name="tradeLicense"
                placeholder="e.g. TRAD/DNCC/012948/2024"
                value={formData.tradeLicense}
                onChange={handleChange}
                error={formErrors.tradeLicense}
                icon={<FileCheck2 size={18} />}
              />

              <Input
                label="TIN / Tax Identification (Optional)"
                name="taxId"
                placeholder="12-digit e-TIN number"
                value={formData.taxId}
                onChange={handleChange}
                error={formErrors.taxId}
                icon={<FileText size={18} />}
              />
            </div>
          </div>

          <div>
            <label htmlFor="description" className="label">
              Business Description & Procurement Volume <span className="text-red-500 ml-0.5">*</span>
            </label>
            <textarea
              id="description"
              name="description"
              rows={4}
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe your current store locations, average monthly garment demand, and product lines of interest (e.g., shirts, panjabis, denims)..."
              className={`input py-3 resize-none ${formErrors.description ? 'border-red-500 ring-1 ring-red-500' : ''}`}
              required
            />
            {formErrors.description && (
              <p className="text-xs text-red-600 mt-1">{formErrors.description}</p>
            )}
          </div>

          <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-gray-500 max-w-sm">
              By submitting, you certify that all commercial information provided is accurate and corresponds to your registered enterprise.
            </p>
            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
              className="w-full sm:w-auto px-8 py-3 font-bold shadow-md gap-2"
            >
              {submitting ? 'Submitting Application...' : 'Submit Wholesale Application'}
              <ArrowRight size={16} />
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
