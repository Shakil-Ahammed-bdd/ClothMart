// frontend/src/utils/formatters.js
// Pure utility functions – no React, no side-effects.

/**
 * Format a number as Bangladeshi Taka.
 * e.g. formatPrice(1500) → "৳1,500.00"
 */
export function formatPrice(amount, decimals = 2) {
  if (amount === null || amount === undefined) return '—';
  return `৳${Number(amount).toLocaleString('en-BD', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

/**
 * Format an ISO date string to a readable date.
 * e.g. "2024-01-15T10:30:00Z" → "Jan 15, 2024"
 */
export function formatDate(dateString) {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

/**
 * Format an ISO date string with time.
 * e.g. "2024-01-15T10:30:00Z" → "Jan 15, 2024 · 4:30 PM"
 */
export function formatDateTime(dateString) {
  if (!dateString) return '—';
  return new Date(dateString).toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/**
 * Truncate text to a max length and append ellipsis.
 */
export function truncate(text, max = 60) {
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/**
 * Convert a string to Title Case.
 */
export function toTitleCase(str) {
  if (!str) return '';
  return str.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/_/g, ' ');
}
