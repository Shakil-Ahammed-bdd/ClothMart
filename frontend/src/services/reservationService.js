// frontend/src/services/reservationService.js
// Client API helpers for temporary stock reservations (supports both authenticated and guest sessions).

import api from './api.js';

const SESSION_STORAGE_KEY = 'clothmart_cart_session';

export function getOrCreateCartSessionKey() {
  let key = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!key || key.length < 24) {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      key = `guest_${crypto.randomUUID().replace(/-/g, '')}`;
    } else {
      key = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}${Math.random().toString(36).slice(2, 10)}`;
    }
    localStorage.setItem(SESSION_STORAGE_KEY, key);
  }
  return key;
}

export function rotateCartSessionKey() {
  let key;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    key = `guest_${crypto.randomUUID().replace(/-/g, '')}`;
  } else {
    key = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}${Math.random().toString(36).slice(2, 10)}`;
  }
  localStorage.setItem(SESSION_STORAGE_KEY, key);
  return key;
}

export const getReservations = async () => {
  const res = await api.get('/reservations');
  return res.data;
};

export const reserveItems = async (items, orderType = 'RETAIL', mode = 'add') => {
  const res = await api.post('/reservations', { items, orderType, mode });
  return res.data;
};

export const updateReservationQty = async (variantId, quantity, orderType = 'RETAIL') => {
  const res = await api.patch(`/reservations/${variantId}`, { quantity, orderType });
  return res.data;
};

export const releaseReservation = async (variantId) => {
  const res = await api.delete(`/reservations/${variantId}`);
  return res.data;
};

export const mergeGuestReservations = async () => {
  const sessionKey = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!sessionKey) return { data: { mergedCount: 0 } };
  const res = await api.post('/reservations/merge', { sessionKey });
  return res.data;
};
