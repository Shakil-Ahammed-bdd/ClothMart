// frontend/src/services/supportChatService.js
// REST + Socket.IO client service for ClothMart Live Support Chat.
// Automatically adapts between real-time Socket.IO (local / persistent Node backend)
// and REST polling fallback (serverless deployments such as Vercel).

import { io } from 'socket.io-client';
import api, { API_BASE_URL } from './api.js';

export function resolveSocketOrigin() {
  if (import.meta.env.VITE_SOCKET_URL) {
    return String(import.meta.env.VITE_SOCKET_URL).trim().replace(/\/+$/, '');
  }
  if (typeof API_BASE_URL === 'string' && /^https?:\/\//i.test(API_BASE_URL)) {
    try {
      return new URL(API_BASE_URL).origin;
    } catch {
      return null;
    }
  }
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return null;
}

export function resolveMediaUrl(url) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  const origin = resolveSocketOrigin();
  if (url.startsWith('/')) {
    return origin && import.meta.env.VITE_API_BASE_URL ? `${origin}${url}` : url;
  }
  return url;
}

export function createClientMessageId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `cm-${crypto.randomUUID()}`;
  }
  return `cm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

let sharedSocket = null;
let sharedSocketToken = null;

export function getSupportSocket(token) {
  if (!token) return null;
  if (sharedSocket && sharedSocketToken === token) {
    if (!sharedSocket.connected) sharedSocket.connect();
    return sharedSocket;
  }
  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
  }
  const origin = resolveSocketOrigin();
  if (!origin) return null;

  sharedSocketToken = token;
  sharedSocket = io(origin, {
    path: '/socket.io',
    auth: { token },
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 8000,
    timeout: 10000,
  });

  return sharedSocket;
}

export function disconnectSupportSocket() {
  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
    sharedSocketToken = null;
  }
}

export function playSupportNotificationSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  } catch {
    // Audio playback may be blocked until user gesture
  }
}

// ── REST Endpoints ─────────────────────────────────────────────

export const fetchMyConversation = async (portal = 'RETAIL') => {
  const res = await api.get('/support-chat/my-conversation', { params: { portal } });
  return res.data?.data;
};

export const fetchStaffConversations = async ({ filter = 'all', search = '', portal = 'ALL', page = 1, limit = 30 } = {}) => {
  const res = await api.get('/support-chat/conversations', {
    params: { filter, search, portal, page, limit },
  });
  return res.data?.data;
};

export const fetchStaffUnreadSummary = async () => {
  const res = await api.get('/support-chat/unread-summary');
  return res.data?.data;
};

export const fetchSupportStaff = async () => {
  const res = await api.get('/support-chat/staff');
  return res.data?.data || [];
};

export const updateStaffPermission = async (staffId, canAccessSupportChat) => {
  const res = await api.patch(`/support-chat/staff/${staffId}/permission`, { canAccessSupportChat });
  return res.data?.data;
};

export const fetchConversationMessages = async (conversationId, { cursor, limit = 50 } = {}) => {
  const res = await api.get(`/support-chat/conversations/${conversationId}/messages`, {
    params: { cursor, limit },
  });
  return res.data?.data;
};

export const sendChatMessageApi = async (conversationId, payload) => {
  const res = await api.post(`/support-chat/conversations/${conversationId}/messages`, payload);
  return res.data?.data;
};

export const markConversationReadApi = async (conversationId) => {
  const res = await api.post(`/support-chat/conversations/${conversationId}/read`);
  return res.data?.data;
};

export const uploadChatAttachment = async (conversationId, file) => {
  const formData = new FormData();
  formData.append('file', file);
  const res = await api.post(`/support-chat/conversations/${conversationId}/attachments`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data?.data;
};

export const claimConversationApi = async (conversationId) => {
  const res = await api.post(`/support-chat/conversations/${conversationId}/claim`);
  return res.data?.data;
};

export const assignConversationApi = async (conversationId, moderatorId) => {
  const res = await api.patch(`/support-chat/conversations/${conversationId}/assign`, { moderatorId });
  return res.data?.data;
};

export const updateConversationStatusApi = async (conversationId, status) => {
  const res = await api.patch(`/support-chat/conversations/${conversationId}/status`, { status });
  return res.data?.data;
};
