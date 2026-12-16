// frontend/src/pages/auth/LoginPage.jsx
// Unified login page for all roles (CUSTOMER, WHOLESALE_CUSTOMER, ADMIN).
// After login, users are redirected to the correct dashboard based on role.

import { useState, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock } from 'lucide-react';
import { useAuth, getHomeRouteForUser } from '../../context/AuthContext.jsx';
import * as authApi             from '../../services/authApi.js';
import Alert                    from '../../components/common/Alert.jsx';
import Button                   from '../../components/common/Button.jsx';
import GoogleSignInButton       from '../../components/common/GoogleSignInButton.jsx';
import ClothMartLogo            from '../../components/common/ClothMartLogo.jsx';

export default function LoginPage() {
  const navigate     = useNavigate();
  const location     = useLocation();
  const { login }    = useAuth();

  const [form, setForm]       = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  const fromObj = location.state?.from;
  const queryRedirect = new URLSearchParams(location.search).get('redirect');
  const redirectTarget = fromObj
    ? `${fromObj.pathname}${fromObj.search || ''}`
    : queryRedirect || null;
  const isCheckoutRedirect =
    Boolean(location.state?.checkoutNotice) ||
    Boolean(redirectTarget && redirectTarget.includes('/checkout'));
  const isRestrictedPortalRedirect = Boolean(
    redirectTarget &&
      (redirectTarget.startsWith('/admin') ||
        redirectTarget.startsWith('/wholesale') ||
        redirectTarget.startsWith('/shop/wholesale'))
  );

  const handleGoogleCredential = useCallback(
    async (idToken) => {
      try {
        setLoading(true);
        setError('');
        const res = await authApi.googleLogin(idToken);
        const { user, token } = res.data.data;

        // Defense-in-depth: Google Sign-In is strictly Retail Customer only
        if (user.role !== 'CUSTOMER') {
          setError('Google Sign-In is only available for Retail Customer accounts.');
          return;
        }

        login(user, token);
        const safeRetailDest =
          redirectTarget && !isRestrictedPortalRedirect ? redirectTarget : '/shop/retail';
        navigate(safeRetailDest, { replace: true });
      } catch (err) {
        setError(
          err.response?.data?.message ||
            err.message ||
            'Google sign-in failed. Please try again.'
        );
      } finally {
        setLoading(false);
      }
    },
    [login, navigate, redirectTarget, isRestrictedPortalRedirect]
  );

  const handleChange = (e) => {
    setError('');
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.email || !form.password) {
      setError('Please enter your email and password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res  = await authApi.login(form.email, form.password);
      const { user, token } = res.data.data;

      // Persist session in context + localStorage
      login(user, token);

      // Redirect based on role / intended destination (without violating role boundaries)
      const roleHome = getHomeRouteForUser(user);
      if (redirectTarget) {
        const isAdminTarget = redirectTarget.startsWith('/admin');
        const isWholesaleTarget = redirectTarget.startsWith('/shop/wholesale') || redirectTarget.startsWith('/wholesale/dashboard');
        const isRetailTarget = redirectTarget === '/' || redirectTarget.startsWith('/shop/retail') || redirectTarget === '/dashboard';
        if (user.role === 'ADMIN' && (isAdminTarget || !isRetailTarget)) {
          return navigate(redirectTarget, { replace: true });
        }
        if (user.role === 'WHOLESALE_CUSTOMER' && !isAdminTarget && !isRetailTarget) {
          return navigate(redirectTarget, { replace: true });
        }
        if (user.role === 'CUSTOMER' && user.wholesaleStatus !== 'PENDING' && user.wholesaleStatus !== 'REJECTED' && !isAdminTarget && !isWholesaleTarget) {
          return navigate(redirectTarget, { replace: true });
        }
      }
      navigate(roleHome, { replace: true });
    } catch (err) {
      let message = err.response?.data?.message;
      if (!message) {
        if (err.code === 'ERR_NETWORK' || !err.response) {
          message = 'Unable to connect to the backend server. Please verify the backend is running on http://localhost:5000.';
        } else {
          message = err.message || 'Login failed. Please try again.';
        }
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* ── Left branding panel (hidden on mobile) ── */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-primary-600 to-primary-800 flex-col justify-between p-12">
        <Link to="/" className="inline-flex items-center">
          <ClothMartLogo variant="horizontal" size="md" tone="dark" />
        </Link>

        <div>
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Bangladesh's Premier<br />Clothing Marketplace
          </h1>
          <p className="text-primary-200 text-lg">
            Shop retail or place bulk wholesale orders — all in one place.
          </p>

          <div className="mt-10 grid grid-cols-2 gap-4">
            {[
              { label: 'Products',      value: '500+'  },
              { label: 'Happy Customers', value: '2,000+' },
              { label: 'Categories',    value: '8+'    },
              { label: 'Wholesale Partners', value: '100+' },
            ].map(({ label, value }) => (
              <div key={label} className="bg-white/10 rounded-2xl p-4">
                <p className="text-2xl font-bold text-white">{value}</p>
                <p className="text-primary-200 text-sm mt-1">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="text-primary-300 text-sm">
          © {new Date().getFullYear()} ClothMart. All rights reserved.
        </p>
      </div>

      {/* ── Right login form ── */}
      <div className="flex-1 flex items-center justify-center p-6 bg-gray-50">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="flex justify-center mb-8 lg:hidden">
            <Link to="/">
              <ClothMartLogo variant="full" size="lg" />
            </Link>
          </div>

          <div className="card p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Welcome back</h2>
              <p className="text-gray-500 text-sm mt-1">Sign in to your account</p>
            </div>

            {location.state?.passwordResetSuccess && (
              <Alert
                type="success"
                message="Your password has been updated successfully. Please sign in with your new password."
                className="mb-5"
              />
            )}

            {isCheckoutRedirect && (
              <Alert
                type="info"
                message="An account is required to complete your order. Your cart items are safely preserved — sign in or create an account to continue to checkout."
                className="mb-5"
              />
            )}

            {error && (
              <Alert type="error" message={error} dismissible className="mb-5" />
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Email */}
              <div>
                <label htmlFor="email" className="label">Email address</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    className="input pl-10"
                    required
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="password" className="label mb-0">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-primary-600 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    id="password"
                    name="password"
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={form.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="input pl-10 pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    tabIndex={-1}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <Button type="submit" fullWidth loading={loading} className="mt-2 py-2.5">
                Sign In
              </Button>
            </form>

            {!isRestrictedPortalRedirect && (
              <div className="mt-5">
                <div className="relative flex items-center justify-center my-4">
                  <div className="border-t border-gray-200 w-full" />
                  <span className="bg-white px-3 text-xs text-gray-400 uppercase tracking-wider shrink-0">
                    Retail Customers Only
                  </span>
                  <div className="border-t border-gray-200 w-full" />
                </div>
                <GoogleSignInButton
                  onCredential={handleGoogleCredential}
                  onError={setError}
                  disabled={loading}
                />
              </div>
            )}

            <p className="text-center text-sm text-gray-500 mt-6">
              Don't have an account?{' '}
              <Link to="/register" state={location.state} className="text-primary-600 font-medium hover:underline">
                Create one
              </Link>
            </p>
          </div>

          {/* Admin hint */}
          <p className="text-center text-xs text-gray-400 mt-4">
            Admin? Log in with your admin credentials above.
          </p>
        </div>
      </div>
    </div>
  );
}
