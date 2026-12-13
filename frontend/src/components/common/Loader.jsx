// frontend/src/components/common/Loader.jsx
// Full-page and inline loading spinners.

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

// Full-page centered loader
export function PageLoader({ message = 'Loading…' }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50">
      <Spinner size={40} />
      <p className="text-gray-500 text-sm font-medium">{message}</p>
    </div>
  );
}

// Inline section loader
export default function Loader({ message = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <Spinner size={32} />
      <p className="text-gray-400 text-sm">{message}</p>
    </div>
  );
}
