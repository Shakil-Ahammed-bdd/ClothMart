// frontend/src/pages/auth/ResetPasswordPage.jsx
// Step 3 of Forgot Password: Set New Password (strictly requires verified resetToken).

import { useState } from 'react';
import { useLocation, useNavigate, Navigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, SquarePen, CheckCircle2 } from 'lucide-react';
import * as authApi from '../../services/authApi.js';
import AuthResetCard from '../../components/common/AuthResetCard.jsx';
import Alert from '../../components/common/Alert.jsx';

function getPasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (!pw) return { label: '', color: 'bg-gray-200', width: '0%' };
  if (score <= 2) return { label: 'Weak', color: 'bg-red-500', width: '35%' };
  if (score === 3) return { label: 'Fair', color: 'bg-amber-500', width: '65%' };
  if (score === 4) return { label: 'Good', color: 'bg-blue-500', width: '85%' };
  return { label: 'Strong', color: 'bg-emerald-500', width: '100%' };
}

export default function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state;

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Guard: cannot access Set New Password without verified OTP resetToken
  if (!state?.email || !state?.resetToken) {
    return <Navigate to="/forgot-password" replace />;
  }

  const strength = getPasswordStrength(newPassword);
  const isLengthOk = newPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(newPassword);
  const hasLower = /[a-z]/.test(newPassword);
  const hasDigit = /[0-9]/.test(newPassword);
  const passwordsMatch = Boolean(confirmPassword) && newPassword === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isLengthOk || !hasUpper || !hasLower || !hasDigit) {
      setError(
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Confirm Password does not match New Password.');
      return;
    }

    try {
      setLoading(true);
      await authApi.resetForgotPassword({
        email: state.email,
        resetToken: state.resetToken,
        newPassword,
      });
      setSuccess(true);
      setTimeout(() => {
        navigate('/login', {
          replace: true,
          state: { passwordResetSuccess: true },
        });
      }, 1500);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to update password. Please verify a new OTP.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthResetCard
      title="Change Password"
      subtitle={`Set a strong new password for ${state.maskedEmail || state.email}`}
      icon={SquarePen}
      footerLinkTo="/login"
      footerLinkText="← Back to Sign In"
    >
      {error && <Alert type="error" message={error} dismissible className="mb-4" />}

      {success ? (
        <div className="bg-white rounded-xl p-5 text-center space-y-2 shadow-sm">
          <CheckCircle2 size={34} className="text-emerald-600 mx-auto" />
          <div className="font-bold text-[#1E2530] text-base">Password Updated!</div>
          <p className="text-xs text-[#5A6577]">
            Redirecting you to Sign In with your new password...
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* New Password */}
          <div>
            <div className="bg-white rounded-xl h-12 sm:h-[52px] px-4 flex items-center shadow-sm border border-white focus-within:border-[#CC0C1D]/40 transition">
              <div className="border-r border-gray-200 pr-3 mr-3 flex items-center">
                <Lock size={18} className="text-[#CC0C1D]" />
              </div>
              <label htmlFor="new-password" className="sr-only">
                New Password
              </label>
              <input
                id="new-password"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setError('');
                  setNewPassword(e.target.value);
                }}
                placeholder="Set New Password"
                className="flex-1 bg-transparent text-sm text-[#1E2530] placeholder:text-gray-400 focus:outline-none min-w-0"
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="text-gray-400 hover:text-gray-600 pl-2"
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
              >
                {showNew ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {/* Password Strength Indicator */}
            {newPassword && (
              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[#5A6577]">
                  <span>Password strength</span>
                  <span className="font-semibold text-[#1E2530]">{strength.label}</span>
                </div>
                <div className="h-1.5 w-full bg-white rounded-full overflow-hidden">
                  <div
                    className={`h-full ${strength.color} transition-all duration-300`}
                    style={{ width: strength.width }}
                  />
                </div>
                <div className="text-[11px] text-[#5A6577] pt-0.5">
                  Must include 8+ chars, uppercase, lowercase, and a number.
                </div>
              </div>
            )}
          </div>

          {/* Confirm New Password */}
          <div>
            <div className="bg-white rounded-xl h-12 sm:h-[52px] px-4 flex items-center shadow-sm border border-white focus-within:border-[#CC0C1D]/40 transition">
              <div className="border-r border-gray-200 pr-3 mr-3 flex items-center">
                <Lock size={18} className="text-[#CC0C1D]" />
              </div>
              <label htmlFor="confirm-password" className="sr-only">
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setError('');
                  setConfirmPassword(e.target.value);
                }}
                placeholder="Confirm New Password"
                className="flex-1 bg-transparent text-sm text-[#1E2530] placeholder:text-gray-400 focus:outline-none min-w-0"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="text-gray-400 hover:text-gray-600 pl-2"
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {confirmPassword && !passwordsMatch && (
              <p className="text-[11px] text-[#CC0C1D] mt-1 font-medium">
                Passwords do not match.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 rounded-xl bg-[#CC0C1D] hover:bg-[#B00A18] disabled:opacity-60 text-white font-semibold text-sm sm:text-base transition shadow-sm flex items-center justify-center"
          >
            {loading ? 'Updating...' : 'Update'}
          </button>
        </form>
      )}
    </AuthResetCard>
  );
}
