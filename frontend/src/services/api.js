// frontend/src/services/api.js
// Axios instance – all API calls go through this single instance.
// Benefits:
//   • One place to set baseURL, headers, timeouts
//   • Request interceptor: automatically attaches the JWT token
//   • Response interceptor: handles 401 (token expired) globally

import axios from 'axios';
import { getOrCreateCartSessionKey } from './reservationService.js';

// Keep all API traffic on this client. Vite injects VITE_API_BASE_URL at build
// time; only local development may use the local backend as a default.
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || (
  import.meta.env.DEV ? '/api' : ''
);

if (!apiBaseUrl) {
  throw new Error('VITE_API_BASE_URL must be configured for production builds.');
}

export const API_BASE_URL = apiBaseUrl;

const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor ──────────────────────────────────────
// Attach the JWT token (stored in localStorage) and non-guessable guest cart session key.
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('clothmart_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    config.headers['x-cart-session'] = getOrCreateCartSessionKey();
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor ─────────────────────────────────────
// If the server returns 401 (token expired / invalid),
// clear localStorage and redirect to login.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('clothmart_token');
      localStorage.removeItem('clothmart_user');
      sessionStorage.removeItem('clothmart_buy_now');
      window.dispatchEvent(new CustomEvent('clothmart:user-logged-out'));
      // Redirect to login only if not already there
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    } else if (error.response?.status === 403 && localStorage.getItem('clothmart_token')) {
      window.dispatchEvent(new CustomEvent('clothmart:auth-refresh'));
    }
    return Promise.reject(error);
  }
);

export default api;
