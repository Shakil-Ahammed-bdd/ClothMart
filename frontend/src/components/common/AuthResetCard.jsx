// frontend/src/components/common/AuthResetCard.jsx
// Reference-Image-matched card shell for Forgot Password, OTP Verification, and Reset Password.

import { Link } from 'react-router-dom';
import { SquarePen } from 'lucide-react';
import ClothMartLogo from './ClothMartLogo.jsx';

export default function AuthResetCard({
  title,
  subtitle,
  icon: Icon = SquarePen,
  children,
  footerLinkTo = '/login',
  footerLinkText = 'Back to Sign In',
}) {
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4 py-12">
      <Link to="/" className="mb-14">
        <ClothMartLogo variant="horizontal" size="sm" tone="light" />
      </Link>
      <div className="w-full max-w-[440px] relative bg-[#EAF2F4] rounded-[24px] px-6 sm:px-9 pt-14 pb-8 shadow-sm">
        {/* Floating circular orange-to-magenta gradient badge */}
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-20 h-20 rounded-full bg-gradient-to-br from-[#FF6A2B] via-[#E52D55] to-[#9E2A6B] flex items-center justify-center shadow-lg ring-4 ring-white">
          <Icon size={32} strokeWidth={2.2} className="text-white" />
        </div>

        <div className="text-center mb-6">
          <h1 className="text-[26px] sm:text-[28px] font-bold text-[#1E2530] tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#5A6577] mt-1.5 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {children}

        {footerLinkTo && (
          <div className="mt-5 text-center">
            <Link
              to={footerLinkTo}
              className="text-xs sm:text-sm font-medium text-[#5A6577] hover:text-[#CC0C1D] transition"
            >
              {footerLinkText}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
