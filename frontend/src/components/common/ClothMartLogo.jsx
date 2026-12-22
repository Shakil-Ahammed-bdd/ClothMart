// frontend/src/components/common/ClothMartLogo.jsx
// Centralized reusable ClothMart Official Logo component.
// Renders the transparent PNG icon directly on the parent background with no white box,
// border, or extra shadow, preserving original aspect ratio and alpha transparency.

import { useState } from 'react';
import officialLogoSrc from '../../assets/clothmart-logo.png';

const FULL_SIZES = {
  xs: 'h-10 w-10',
  sm: 'h-12 w-12',
  md: 'h-16 w-16',
  lg: 'h-24 w-24',
  xl: 'h-28 w-28',
};

const MARK_SIZES = {
  xs: 'h-7 w-7',
  sm: 'h-10 w-10',
  md: 'h-11 w-11 sm:h-12 sm:w-12',
  lg: 'h-16 w-16',
  xl: 'h-24 w-24',
};

const TEXT_SIZES = {
  xs: 'text-sm',
  sm: 'text-lg sm:text-xl',
  md: 'text-xl sm:text-2xl',
  lg: 'text-2xl sm:text-3xl',
  xl: 'text-3xl sm:text-4xl',
};

export default function ClothMartLogo({
  variant = 'horizontal',
  size = 'sm',
  tone = 'light',
  subtitle = '',
  className = '',
  alt = 'ClothMart Logo',
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (variant === 'full') {
    return (
      <div
        className={`inline-flex items-center justify-center shrink-0 ${
          FULL_SIZES[size] || FULL_SIZES.md
        } ${className}`}
      >
        {!imgFailed ? (
          <img
            src={officialLogoSrc}
            alt={alt}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain block"
          />
        ) : (
          <span className="font-black text-[#1E4F91] text-xs tracking-tight">ClothMart</span>
        )}
      </div>
    );
  }

  if (variant === 'mark') {
    return (
      <div
        className={`inline-flex items-center justify-center shrink-0 ${
          MARK_SIZES[size] || MARK_SIZES.sm
        } ${className}`}
      >
        {!imgFailed ? (
          <img
            src={officialLogoSrc}
            alt={alt}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain block"
          />
        ) : (
          <span className="font-black text-[#EA6A1A] text-xs">CM</span>
        )}
      </div>
    );
  }

  // Default: 'horizontal' -> transparent ClothMart icon + ClothMart wordmark
  const isDark = tone === 'dark';
  return (
    <div className={`inline-flex items-center gap-2 shrink-0 ${className}`}>
      <div
        className={`inline-flex items-center justify-center shrink-0 ${
          MARK_SIZES[size] || MARK_SIZES.sm
        }`}
      >
        {!imgFailed ? (
          <img
            src={officialLogoSrc}
            alt={alt}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain block"
          />
        ) : (
          <span className="font-black text-[#EA6A1A] text-xs">CM</span>
        )}
      </div>
      <div className="min-w-0 leading-tight">
        <span
          className={`font-black tracking-tight block ${TEXT_SIZES[size] || TEXT_SIZES.sm} ${
            isDark ? 'text-white' : 'text-[#1E4F91]'
          }`}
        >
          <span className="text-[#EA6A1A]">Cloth</span>Mart
        </span>
        {subtitle && (
          <span
            className={`text-[10px] uppercase font-bold block tracking-wider -mt-0.5 ${
              isDark ? 'text-gray-400' : 'text-gray-500'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
