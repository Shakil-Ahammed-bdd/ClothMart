// frontend/src/pages/auth/VerifyOtpPage.jsx
// Step 2 of Forgot Password: 6-digit OTP verification with auto-focus, paste,
// 5-minute expiry countdown, and 60-second resend cooldown.

import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Navigate } from 'react-router-dom';
import { SquarePen, RefreshCw } from 'lucide-react';
import * as authApi from '../../services/authApi.js';
import AuthResetCard from '../../components/common/AuthResetCard.jsx';
import Alert from '../../components/common/Alert.jsx';

export default function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state;

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [expiryLeft, setExpiryLeft] = useState(state?.expiresInSeconds || 300);
  const [cooldownLeft, setCooldownLeft] = useState(state?.resendCooldownSeconds || 60);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(state?.notice || '');

  const inputRefs = useRef([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setExpiryLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldownLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!state?.email) {
    return <Navigate to="/forgot-password" replace />;
  }

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleDigitChange = (index, rawVal) => {
    setError('');
    const cleaned = rawVal.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    // Handle multi-digit paste/autofill into a single input
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      setDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) {
          if (chars[i] !== undefined) next[i] = chars[i];
        }
        return next;
      });
      const focusIdx = Math.min(5, chars.length - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    setError('');
    inputRefs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length !== 6) {
      setError('Please enter the complete 6-digit verification code.');
      return;
    }
    if (expiryLeft <= 0) {
      setError('This verification code has expired. Please resend a new code.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const res = await authApi.verifyForgotPasswordOtp(state.email, otp);
      const { resetToken } = res.data.data;
      navigate('/forgot-password/reset-password', {
        replace: true,
        state: {
          email: state.email,
          maskedEmail: state.maskedEmail,
          resetToken,
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          'OTP verification failed. Please check the code and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldownLeft > 0 || resending) return;
    try {
      setResending(true);
      setError('');
      const res = await authApi.requestForgotPasswordOtp(state.email);
      const data = res.data?.data || {};
      setDigits(['', '', '', '', '', '']);
      setExpiryLeft(data.expiresInSeconds || 300);
      setCooldownLeft(data.resendCooldownSeconds || 60);
      setNotice('A new 6-digit verification code has been sent to your email.');
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to resend OTP right now.');
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthResetCard
      title="Verify Code"
      subtitle={
        <>
          Enter the 6-digit verification code sent to{' '}
          <span className="font-semibold text-[#1E2530]">{state.maskedEmail || state.email}</span>
        </>
      }
      icon={SquarePen}
      footerLinkTo="/forgot-password"
      footerLinkText="← Use a different email"
    >
      {notice && <Alert type="info" message={notice} dismissible className="mb-4" />}
      {error && <Alert type="error" message={error} dismissible className="mb-4" />}

      <form onSubmit={handleVerify} className="space-y-5" noValidate>
        <div>
          <label className="sr-only">6-digit Verification Code</label>
          <div className="grid grid-cols-6 gap-2 sm:gap-2.5" onPaste={handlePaste}>
            {digits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                maxLength={6}
                aria-label={`OTP digit ${idx + 1}`}
                value={digit}
                onChange={(e) => handleDigitChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                className="w-full h-12 sm:h-[52px] rounded-xl bg-white text-center text-lg sm:text-xl font-bold text-[#1E2530] shadow-sm border border-gray-200 focus:border-[#CC0C1D] focus:ring-2 focus:ring-[#CC0C1D]/20 focus:outline-none transition"
              />
            ))}
          </div>

          <div className="flex items-center justify-between mt-3 text-xs text-[#5A6577]">
            <span>
              Expires in:{' '}
              <strong className={expiryLeft <= 30 ? 'text-[#CC0C1D]' : 'text-[#1E2530]'}>
                {formatTimer(expiryLeft)}
              </strong>
            </span>

            <button
              type="button"
              onClick={handleResend}
              disabled={cooldownLeft > 0 || resending}
              className="inline-flex items-center gap-1 font-semibold text-[#CC0C1D] hover:text-[#B00A18] disabled:text-gray-400 disabled:cursor-not-allowed transition"
            >
              <RefreshCw size={12} className={resending ? 'animate-spin' : ''} />
              {cooldownLeft > 0 ? `Resend in ${cooldownLeft}s` : 'Resend OTP'}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || digits.join('').length !== 6}
          className="w-full h-12 rounded-xl bg-[#CC0C1D] hover:bg-[#B00A18] disabled:opacity-60 text-white font-semibold text-sm sm:text-base transition shadow-sm flex items-center justify-center"
        >
          {loading ? 'Verifying...' : 'Verify OTP'}
        </button>
      </form>
    </AuthResetCard>
  );
}
