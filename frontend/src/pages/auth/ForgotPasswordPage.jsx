// frontend/src/pages/auth/ForgotPasswordPage.jsx
// Step 1 of Forgot Password: enter registered email to receive a 6-digit OTP.

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, SquarePen } from 'lucide-react';
import * as authApi from '../../services/authApi.js';
import AuthResetCard from '../../components/common/AuthResetCard.jsx';
import Alert from '../../components/common/Alert.jsx';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res = await authApi.requestForgotPasswordOtp(cleanEmail);
      const data = res.data?.data || {};
      navigate('/forgot-password/verify-otp', {
        state: {
          email: cleanEmail.toLowerCase(),
          maskedEmail: data.maskedEmail || cleanEmail,
          expiresInSeconds: data.expiresInSeconds || 300,
          resendCooldownSeconds: data.resendCooldownSeconds || 60,
          notice: data.message,
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'Unable to process your request. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthResetCard
      title="Forgot Password"
      subtitle="Enter your registered email address and we will send a 6-digit verification code."
      icon={SquarePen}
      footerLinkTo="/login"
      footerLinkText="← Back to Sign In"
    >
      {error && <Alert type="error" message={error} dismissible className="mb-4" />}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="bg-white rounded-xl h-12 sm:h-[52px] px-4 flex items-center shadow-sm border border-white focus-within:border-[#CC0C1D]/40 transition">
          <div className="border-r border-gray-200 pr-3 mr-3 flex items-center">
            <Mail size={18} className="text-[#CC0C1D]" />
          </div>
          <label htmlFor="forgot-email" className="sr-only">
            Email Address
          </label>
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setError('');
              setEmail(e.target.value);
            }}
            placeholder="Registered Email Address"
            className="flex-1 bg-transparent text-sm text-[#1E2530] placeholder:text-gray-400 focus:outline-none min-w-0"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-12 rounded-xl bg-[#CC0C1D] hover:bg-[#B00A18] disabled:opacity-60 text-white font-semibold text-sm sm:text-base transition shadow-sm flex items-center justify-center"
        >
          {loading ? 'Sending OTP...' : 'Send Verification Code'}
        </button>
      </form>
    </AuthResetCard>
  );
}
