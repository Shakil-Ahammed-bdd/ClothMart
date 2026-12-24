// frontend/src/components/common/Loader.jsx
// Full-page and inline loading screens with animated Original ClothMart Logo & Wordmark.

import ClothMartLogo from './ClothMartLogo.jsx';

export function Spinner({ size = 24, className = '' }) {
  return (
    <svg
      className={`animate-spin text-primary-600 ${className}`}
      style={{ width: size, height: size }}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
      />
    </svg>
  );
}

function AnimatedBrandLoader({ logoSize = 'lg', compact = false, message = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center text-center select-none">
      <div className="relative flex items-center justify-center">
        <span
          className="absolute inset-0 rounded-3xl bg-gradient-to-tr from-[#EA6A1A]/25 to-[#1E4F91]/25 blur-md animate-pulse"
          aria-hidden="true"
        />
        <div className="relative animate-logo-float">
          <ClothMartLogo variant="mark" size={logoSize} />
        </div>
      </div>

      <div className="mt-3 animate-brand-reveal">
        <div
          className={`font-black tracking-tight animate-pulse ${
            compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
          }`}
        >
          <span className="text-[#EA6A1A]">Cloth</span>
          <span className="text-[#1E4F91]">Mart</span>
        </div>
        <div className="mt-2 flex items-center justify-center gap-1.5" aria-hidden="true">
          <span className="w-2 h-2 rounded-full bg-[#EA6A1A] animate-bounce [animation-delay:-0.24s]" />
          <span className="w-2 h-2 rounded-full bg-[#1E4F91] animate-bounce [animation-delay:-0.12s]" />
          <span className="w-2 h-2 rounded-full bg-[#EA6A1A] animate-bounce" />
        </div>
      </div>

      {message && (
        <p className="mt-2.5 text-gray-500 text-xs sm:text-sm font-medium">{message}</p>
      )}
    </div>
  );
}

// Full-page centered loader
export function PageLoader({ message = 'Loading…' }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-gradient-to-b from-white via-primary-50/40 to-accent-50/30">
      <AnimatedBrandLoader logoSize="xl" message={message} />
    </div>
  );
}

// Minimal brand-text loader for Admin Dashboard & clean transitions (no rotating spinner)
export function BrandTextLoader({ message = '', compact = false }) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center select-none ${
        compact ? 'py-6 px-4' : 'min-h-[40vh] py-12 px-4'
      }`}
      role="status"
      aria-live="polite"
      aria-label={message || 'Loading ClothMart'}
    >
      <span
        className={`font-black tracking-tight animate-pulse ${
          compact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'
        }`}
      >
        <span className="text-[#EA6A1A]">Cloth</span>
        <span className="text-[#1E4F91]">Mart</span>
      </span>
      {message && (
        <p className="mt-1.5 text-gray-500 text-xs font-medium">{message}</p>
      )}
    </div>
  );
}

// Inline section loader
export default function Loader({ message = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4">
      <AnimatedBrandLoader logoSize="lg" compact message={message} />
    </div>
  );
}
