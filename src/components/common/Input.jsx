// frontend/src/components/common/Input.jsx
// Reusable controlled input (text, email, password, number, etc.)
// Displays label, error message, and optional icon.

import { forwardRef } from 'react';

const Input = forwardRef(function Input(
  {
    label,
    name,
    type       = 'text',
    placeholder= '',
    value,
    onChange,
    error,
    icon,
    disabled   = false,
    required   = false,
    className  = '',
    ...rest
  },
  ref
) {
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={name} className="label">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}

      <div className="relative">
        {icon && (
          <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-gray-400">
            {icon}
          </div>
        )}
        <input
          ref={ref}
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className={[
            'input',
            icon ? 'pl-10' : '',
            error ? 'input-error' : '',
            disabled ? 'opacity-60 cursor-not-allowed bg-gray-50' : '',
            className,
          ].join(' ')}
          {...rest}
        />
      </div>

      {error && <p className="error-text">{error}</p>}
    </div>
  );
});

export default Input;
