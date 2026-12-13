// frontend/src/components/common/Button.jsx
// Reusable button component.
// Accepts: variant (primary|secondary|danger|ghost|outline), size (sm|md|lg),
//          loading state, disabled, onClick, children, type, fullWidth.

import { Loader2 } from 'lucide-react';

const variants = {
  primary:  'bg-primary-600 text-white hover:bg-primary-700 focus:ring-primary-500',
  secondary:'bg-white text-primary-600 border border-primary-600 hover:bg-primary-50 focus:ring-primary-500',
  danger:   'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500',
  ghost:    'bg-transparent text-gray-600 hover:bg-gray-100 focus:ring-gray-400',
  outline:  'bg-transparent text-gray-700 border border-gray-300 hover:bg-gray-50 focus:ring-gray-400',
  success:  'bg-green-600 text-white hover:bg-green-700 focus:ring-green-500',
};

const sizes = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2   text-sm',
  lg: 'px-6 py-3   text-base',
};

export default function Button({
  children,
  variant  = 'primary',
  size     = 'md',
  loading  = false,
  disabled = false,
  fullWidth= false,
  type     = 'button',
  onClick,
  className= '',
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium',
        'transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant] ?? variants.primary,
        sizes[size]        ?? sizes.md,
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}
