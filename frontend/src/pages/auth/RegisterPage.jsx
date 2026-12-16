// frontend/src/pages/auth/RegisterPage.jsx
// Self-registration page for retail customers only.
// Wholesale application is submitted from the customer dashboard after registering.

import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, User, Mail, Lock, Phone, ShoppingBag, Building2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import * as authApi from '../../services/authApi.js';
import { submitWholesaleApplication } from '../../features/wholesale/services/wholesaleService.js';
import Alert from '../../components/common/Alert.jsx';
import Button from '../../components/common/Button.jsx';
import GoogleSignInButton from '../../components/common/GoogleSignInButton.jsx';
import ClothMartLogo from '../../components/common/ClothMartLogo.jsx';

/**
 * Standalone FormField component declared OUTSIDE RegisterPage.
 * Keeping this component in module scope prevents React from re-creating the
 * component type on every keystroke, ensuring inputs never unmount or lose focus.
 */
function FormField({
  id,
  label,
  type = 'text',
  icon: Icon,
  placeholder,
  value,
  onChange,
  error,
  showToggle,
  isShown,
  onToggle,
  required,
  autoComplete,
}) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
          />
        )}
        <input
          id={id}
          name={id}
          type={showToggle ? (isShown ? 'text' : 'password') : type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className={`input ${Icon ? 'pl-10' : ''} ${showToggle ? 'pr-10' : ''} ${error ? 'input-error' : ''}`}
          required={required}
        />
        {showToggle && (
          <button
            type="button"
            onClick={onToggle}
            tabIndex={-1}
            aria-label={isShown ? 'Hide password' : 'Show password'}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none"
          >
            {isShown ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, refreshUser } = useAuth();

  const fromObj = location.state?.from;
  const queryRedirect = new URLSearchParams(location.search).get('redirect');
  const redirectTarget = fromObj
    ? `${fromObj.pathname}${fromObj.search || ''}`
    : queryRedirect || null;
  const isCheckoutRedirect =
    Boolean(location.state?.checkoutNotice) ||
    Boolean(redirectTarget && redirectTarget.includes('/checkout'));

  const [accountType, setAccountType] = useState(
    location.state?.accountType === 'WHOLESALE' ? 'WHOLESALE' : 'RETAIL'
  );

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    businessName: '',
    businessType: 'Retailer (Physical Clothing Store)',
    businessAddress: '',
    description: '',
  });

  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setError('');
    setFieldErrors((prev) => (prev[name] ? { ...prev, [name]: '' } : prev));
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  // Client-side validation matching backend rules
  const validate = () => {
    const errs = {};

    if (!form.name.trim()) {
      errs.name = 'Full name is required';
    } else if (form.name.trim().length < 2 || form.name.trim().length > 60) {
      errs.name = 'Name must be 2–60 characters';
    }

    if (!form.email.trim()) {
      errs.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Please provide a valid email address';
    }

    if (!form.password) {
      errs.password = 'Password is required';
    } else if (form.password.length < 8) {
      errs.password = 'Password must be at least 8 characters';
    } else if (!/[A-Z]/.test(form.password)) {
      errs.password = 'Password must contain at least one uppercase letter';
    } else if (!/[a-z]/.test(form.password)) {
      errs.password = 'Password must contain at least one lowercase letter';
    } else if (!/[0-9]/.test(form.password)) {
      errs.password = 'Password must contain at least one number';
    }

    if (form.password !== form.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }

    if (form.phone.trim() && !/^(\+880|0)?1[3-9]\d{8}$/.test(form.phone.trim())) {
      errs.phone = 'Please provide a valid Bangladeshi phone number (e.g. 01XXXXXXXXX)';
    }

    if (accountType === 'WHOLESALE') {
      if (!form.phone.trim()) {
        errs.phone = 'Business phone number is required for wholesale registration';
      }
      if (!form.businessName.trim() || form.businessName.trim().length < 2) {
        errs.businessName = 'Business name is required (at least 2 characters)';
      }
      if (!form.businessAddress.trim() || form.businessAddress.trim().length < 5) {
        errs.businessAddress = 'Business address is required (at least 5 characters)';
      }
      if (!form.description.trim() || form.description.trim().length < 10) {
        errs.description = 'Business description must be at least 10 characters';
      }
    }

    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }

    try {
      setLoading(true);
      setError('');
      setFieldErrors({});

      const res = await authApi.register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim() || undefined,
      });

      const { user, token } = res.data.data;
      login(user, token);

      if (accountType === 'WHOLESALE') {
        await submitWholesaleApplication({
          businessName: form.businessName.trim(),
          contactPerson: form.name.trim(),
          businessEmail: form.email.trim(),
          phone: form.phone.trim(),
          businessAddress: form.businessAddress.trim(),
          businessType: form.businessType,
          description: form.description.trim(),
        });
        await refreshUser();
        navigate('/wholesale/application-status', { replace: true });
      } else {
        navigate(redirectTarget || '/shop/retail', { replace: true });
      }
    } catch (err) {
      const serverErrors = err.response?.data?.errors;
      if (serverErrors?.length) {
        const map = {};
        serverErrors.forEach((eItem) => {
          const field = eItem.path || eItem.param;
          if (field) map[field] = eItem.msg;
        });
        setFieldErrors(map);
      } else {
        let message = err.response?.data?.message;
        if (!message) {
          if (err.code === 'ERR_NETWORK' || !err.response) {
            message = 'Unable to connect to the backend server. Please verify the backend is running on http://localhost:5000.';
          } else {
            message = err.message || 'Registration failed. Please try again.';
          }
        }
        setError(message);
        if (err.response?.status === 409) {
          setFieldErrors((prev) => ({ ...prev, email: message }));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left branding panel */}
      <div className="hidden lg:flex lg:w-5/12 bg-gradient-to-br from-primary-700 to-primary-900 flex-col justify-between p-12">
        <Link to="/" className="inline-flex items-center">
          <ClothMartLogo variant="horizontal" size="md" tone="dark" />
        </Link>
        <div>
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Join ClothMart Today
          </h1>
          <ul className="space-y-3 text-primary-200">
            {[
              'Browse 500+ clothing products',
              'Exclusive deals and discounts',
              'Apply for wholesale pricing',
              'Track all your orders easily',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-primary-500 flex items-center justify-center text-white text-xs">
                  ✓
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-primary-300 text-sm">© {new Date().getFullYear()} ClothMart</p>
      </div>

      {/* Right form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-gray-50 overflow-y-auto">
        <div className="w-full max-w-md py-8">
          {/* Mobile logo */}
          <div className="flex justify-center mb-8 lg:hidden">
            <Link to="/">
              <ClothMartLogo variant="full" size="lg" />
            </Link>
          </div>

          <div className="card p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Create an account</h2>
              <p className="text-gray-500 text-sm mt-1">
                Selected account type:{' '}
                <span className="font-bold text-primary-700">
                  {accountType === 'WHOLESALE' ? 'Wholesale Customer (Application Required)' : 'Retail Customer'}
                </span>
              </p>
            </div>

            {isCheckoutRedirect && (
              <Alert
                type="info"
                message="Create a Retail Customer account to complete your order. Your cart items and selected variants are safely preserved."
                className="mb-5"
              />
            )}

            {error && <Alert type="error" message={error} dismissible className="mb-5" />}

            {/* Account Type Selection */}
            <div className="mb-5">
              <label className="label">Account Type</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAccountType('RETAIL')}
                  className={`text-left p-3.5 rounded-xl border-2 transition relative ${
                    accountType === 'RETAIL'
                      ? 'border-primary-600 bg-primary-50/60 shadow-sm'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="inline-flex items-center gap-1.5 font-bold text-xs text-gray-900">
                      <ShoppingBag size={14} className="text-primary-600" />
                      Retail Customer
                    </span>
                    {accountType === 'RETAIL' && <CheckCircle2 size={15} className="text-primary-600" />}
                  </div>
                  <p className="text-[11px] text-gray-500 leading-snug">
                    Everyday clothing shopping, retail prices &amp; standard checkout.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setAccountType('WHOLESALE')}
                  className={`text-left p-3.5 rounded-xl border-2 transition relative ${
                    accountType === 'WHOLESALE'
                      ? 'border-indigo-600 bg-indigo-50/60 shadow-sm'
                      : 'border-gray-200 bg-white hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="inline-flex items-center gap-1.5 font-bold text-xs text-gray-900">
                      <Building2 size={14} className="text-indigo-600" />
                      Wholesale Customer
                    </span>
                    {accountType === 'WHOLESALE' && <CheckCircle2 size={15} className="text-indigo-600" />}
                  </div>
                  <p className="text-[11px] text-gray-500 leading-snug">
                    Bulk MOQ orders &amp; wholesale pricing after business application &amp; Admin approval.
                  </p>
                </button>
              </div>
              {accountType === 'WHOLESALE' && (
                <p className="text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2 mt-2">
                  After creating your account, you will be guided to submit your wholesale business application for Admin review.
                </p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <FormField
                id="name"
                label="Full Name"
                icon={User}
                placeholder="Your full name"
                value={form.name}
                onChange={handleChange}
                error={fieldErrors.name}
                autoComplete="name"
                required
              />

              <FormField
                id="email"
                label="Email Address"
                icon={Mail}
                placeholder="you@example.com"
                type="email"
                value={form.email}
                onChange={handleChange}
                error={fieldErrors.email}
                autoComplete="email"
                required
              />

              {accountType === 'WHOLESALE' && (
                <div className="space-y-4 pt-2 border-t border-indigo-100">
                  <p className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
                    Wholesale Business Application (Pending Admin Approval)
                  </p>
                  <FormField
                    id="businessName"
                    label="Business / Store Name"
                    icon={Building2}
                    placeholder="e.g. Dhaka Apparel Mart"
                    value={form.businessName}
                    onChange={handleChange}
                    error={fieldErrors.businessName}
                    required
                  />
                  <div>
                    <label htmlFor="businessType" className="label">
                      Business Type<span className="text-red-500 ml-0.5">*</span>
                    </label>
                    <select
                      id="businessType"
                      name="businessType"
                      value={form.businessType}
                      onChange={handleChange}
                      className="input"
                    >
                      <option value="Retailer (Physical Clothing Store)">Retailer (Physical Clothing Store)</option>
                      <option value="Boutique Store">Boutique Store</option>
                      <option value="Distributor / Wholesaler">Distributor / Wholesaler</option>
                      <option value="Online Clothing Brand">Online Clothing Brand</option>
                    </select>
                  </div>
                  <FormField
                    id="businessAddress"
                    label="Business Address"
                    placeholder="Full shop / warehouse address"
                    value={form.businessAddress}
                    onChange={handleChange}
                    error={fieldErrors.businessAddress}
                    required
                  />
                  <div>
                    <label htmlFor="description" className="label">
                      Business Description<span className="text-red-500 ml-0.5">*</span>
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      rows={2}
                      value={form.description}
                      onChange={handleChange}
                      placeholder="Briefly describe your store and monthly bulk clothing needs..."
                      className={`input ${fieldErrors.description ? 'input-error' : ''}`}
                      required
                    />
                    {fieldErrors.description && <p className="error-text">{fieldErrors.description}</p>}
                  </div>
                </div>
              )}

              <FormField
                id="password"
                label="Password"
                icon={Lock}
                placeholder="Min 8 chars, 1 uppercase, 1 lowercase, 1 number"
                showToggle
                isShown={showPass}
                onToggle={() => setShowPass((p) => !p)}
                value={form.password}
                onChange={handleChange}
                error={fieldErrors.password}
                autoComplete="new-password"
                required
              />

              <FormField
                id="confirmPassword"
                label="Confirm Password"
                icon={Lock}
                placeholder="Repeat password"
                showToggle
                isShown={showConfirm}
                onToggle={() => setShowConfirm((p) => !p)}
                value={form.confirmPassword}
                onChange={handleChange}
                error={fieldErrors.confirmPassword}
                autoComplete="new-password"
                required
              />

              <FormField
                id="phone"
                label="Phone (optional)"
                icon={Phone}
                placeholder="01XXXXXXXXX"
                type="tel"
                value={form.phone}
                onChange={handleChange}
                error={fieldErrors.phone}
                autoComplete="tel"
              />

              {/* Password rules hint */}
              <p className="text-xs text-gray-400">
                Password must be 8+ characters with at least one uppercase letter, one lowercase letter, and one number.
              </p>

              <Button type="submit" fullWidth loading={loading} className="py-2.5 mt-2 font-bold">
                Create Account
              </Button>
            </form>

            {accountType === 'RETAIL' && (
              <div className="mt-5">
                <div className="relative flex items-center justify-center my-4">
                  <div className="border-t border-gray-200 w-full" />
                  <span className="bg-white px-3 text-xs text-gray-400 uppercase tracking-wider shrink-0">
                    Or Continue with Google (Retail)
                  </span>
                  <div className="border-t border-gray-200 w-full" />
                </div>
                <GoogleSignInButton
                  onCredential={async (idToken) => {
                    try {
                      setLoading(true);
                      setError('');
                      const res = await authApi.googleLogin(idToken);
                      const { user, token } = res.data.data;
                      if (user.role !== 'CUSTOMER') {
                        setError('Google Sign-In is only available for Retail Customer accounts.');
                        return;
                      }
                      login(user, token);
                      navigate(redirectTarget || '/shop/retail', { replace: true });
                    } catch (err) {
                      setError(err.response?.data?.message || err.message || 'Google sign-in failed.');
                    } finally {
                      setLoading(false);
                    }
                  }}
                  onError={setError}
                  disabled={loading}
                />
              </div>
            )}

            <p className="text-center text-sm text-gray-500 mt-6">
              Already have an account?{' '}
              <Link to="/login" state={location.state} className="text-primary-600 font-medium hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
