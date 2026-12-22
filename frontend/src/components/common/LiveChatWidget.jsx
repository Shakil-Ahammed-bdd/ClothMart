// frontend/src/components/common/LiveChatWidget.jsx
// Floating ClothMart Live Support Chat launcher & private customer messaging window.
// Replaces the floating WhatsApp launcher while leaving Contact page WhatsApp details intact.

import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import {
  MessageSquareHeart,
  X,
  Send,
  Paperclip,
  Volume2,
  VolumeX,
  Check,
  CheckCheck,
  Clock,
  FileText,
  Download,
  LogIn,
  UserPlus,
  ShieldCheck,
  WifiOff,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import ClothMartLogo from './ClothMartLogo.jsx';
import ScrollNavigationButtons from './ScrollNavigationButtons.jsx';
import {
  createClientMessageId,
  fetchConversationMessages,
  fetchMyConversation,
  getSupportSocket,
  markConversationReadApi,
  playSupportNotificationSound,
  resolveMediaUrl,
  sendChatMessageApi,
  uploadChatAttachment,
} from '../../services/supportChatService.js';

function formatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function Avatar({ name, src, size = 'sm', role = 'CUSTOMER' }) {
  const dim = size === 'sm' ? 'w-7 h-7 text-[11px]' : 'w-9 h-9 text-xs';
  const ring =
    role === 'MAIN_ADMIN'
      ? 'bg-gradient-to-br from-amber-500 to-rose-600 text-white'
      : role === 'MODERATOR'
        ? 'bg-gradient-to-br from-rose-500 to-pink-600 text-white'
        : 'bg-gray-200 text-gray-700';

  if (src) {
    return (
      <img
        src={resolveMediaUrl(src)}
        alt={name || 'User'}
        className={`${dim} rounded-full object-cover shrink-0 border border-white shadow-sm`}
      />
    );
  }
  return (
    <div className={`${dim} ${ring} rounded-full flex items-center justify-center font-bold shrink-0 shadow-sm`}>
      {(name || 'C').charAt(0).toUpperCase()}
    </div>
  );
}

export default function LiveChatWidget() {
  const { user, token, isAuthenticated, isWholesale } = useAuth();
  const location = useLocation();
  const portal = location.pathname.includes('wholesale') || isWholesale ? 'WHOLESALE' : 'RETAIL';

  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [input, setInput] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [staffTyping, setStaffTyping] = useState(null);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('clothmart_chat_muted') === '1';
    } catch {
      return false;
    }
  });
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const lastSoundMsgIdRef = useRef(null);

  const scrollToBottom = useCallback((smooth = true) => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    });
  }, []);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('clothmart_chat_muted', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const mergeMessages = useCallback((incoming) => {
    setMessages((prev) => {
      const map = new Map();
      for (const m of prev) {
        const key = m.clientMessageId || `id:${m.id}`;
        map.set(key, m);
      }
      for (const m of incoming) {
        const key = m.clientMessageId || `id:${m.id}`;
        const existing = map.get(key);
        map.set(key, existing ? { ...existing, ...m, _optimistic: false } : m);
      }
      return Array.from(map.values()).sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    });
  }, []);

  const loadConversationAndMessages = useCallback(async ({ silent = false } = {}) => {
    if (!isAuthenticated || !token) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const conv = await fetchMyConversation(portal);
      setConversation(conv);
      setUnreadCount(conv?.customerUnreadCount || 0);
      if (conv?.id) {
        const data = await fetchConversationMessages(conv.id, { limit: 50 });
        if (data?.messages) {
          mergeMessages(data.messages);
          setHasMore(Boolean(data.hasMore));
          setNextCursor(data.nextCursor || null);
        }
      }
    } catch (err) {
      if (!silent) {
        setError(err.response?.data?.message || 'Unable to connect to live support right now.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [isAuthenticated, token, portal, mergeMessages]);

  // Background unread count check when authenticated
  useEffect(() => {
    if (!isAuthenticated || !token) {
      setConversation(null);
      setMessages([]);
      setUnreadCount(0);
      return;
    }
    let active = true;
    fetchMyConversation(portal)
      .then((conv) => {
        if (!active || !conv) return;
        setConversation(conv);
        setUnreadCount(conv.customerUnreadCount || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, token, portal]);

  // Load full history and mark as read when drawer opens
  useEffect(() => {
    if (!open || !isAuthenticated || !token) return;
    loadConversationAndMessages().then(() => scrollToBottom(false));
  }, [open, isAuthenticated, token, loadConversationAndMessages, scrollToBottom]);

  // Mark conversation as read when open and new unread arrives
  useEffect(() => {
    if (!open || !conversation?.id || unreadCount === 0) return;
    markConversationReadApi(conversation.id)
      .then(() => {
        setUnreadCount(0);
        const sock = getSupportSocket(token);
        sock?.emit('chat:read', { conversationId: conversation.id });
      })
      .catch(() => {});
  }, [open, conversation?.id, unreadCount, token]);

  // Socket.IO connection & real-time events
  useEffect(() => {
    if (!isAuthenticated || !token) return;
    const socket = getSupportSocket(token);
    if (!socket) return;

    const onConnect = () => {
      setSocketConnected(true);
      if (conversation?.id) {
        socket.emit('chat:join', { conversationId: conversation.id });
      }
    };
    const onDisconnect = () => setSocketConnected(false);

    const onNewMessage = ({ message, conversation: updatedConv }) => {
      if (!message || message.isInternalNote) return;
      if (conversation?.id && message.conversationId !== conversation.id) return;

      mergeMessages([message]);
      if (updatedConv) setConversation(updatedConv);

      const isFromStaff = message.senderRole !== 'CUSTOMER';
      if (isFromStaff && lastSoundMsgIdRef.current !== message.id) {
        lastSoundMsgIdRef.current = message.id;
        if (!muted) playSupportNotificationSound();
        if (!open) {
          setUnreadCount(updatedConv?.customerUnreadCount ?? ((c) => c + 1));
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification(`${message.senderName} (${message.senderRoleLabel})`, {
              body: message.message || 'Sent you an attachment',
            });
          }
        } else {
          markConversationReadApi(message.conversationId).catch(() => {});
        }
      }
      if (open) scrollToBottom();
    };

    const onReadUpdated = ({ conversationId, readerRole, readAt }) => {
      if (!conversation?.id || conversationId !== conversation.id) return;
      if (readerRole === 'STAFF') {
        setMessages((prev) =>
          prev.map((m) => (m.isReadByStaff ? m : { ...m, isReadByStaff: true, readByStaffAt: readAt }))
        );
      } else if (readerRole === 'CUSTOMER') {
        setUnreadCount(0);
      }
    };

    const onTyping = ({ conversationId, name, isStaff, isTyping }) => {
      if (!conversation?.id || conversationId !== conversation.id || !isStaff) return;
      setStaffTyping(isTyping ? name || 'Support' : null);
    };

    const onConvUpdate = ({ conversation: updatedConv }) => {
      if (updatedConv && (!conversation?.id || updatedConv.id === conversation.id)) {
        setConversation(updatedConv);
        if (!open) setUnreadCount(updatedConv.customerUnreadCount || 0);
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('chat:message:new', onNewMessage);
    socket.on('chat:read:updated', onReadUpdated);
    socket.on('chat:typing', onTyping);
    socket.on('chat:status:updated', onConvUpdate);
    socket.on('chat:assignment:updated', onConvUpdate);

    if (socket.connected) {
      setSocketConnected(true);
      if (conversation?.id) socket.emit('chat:join', { conversationId: conversation.id });
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('chat:message:new', onNewMessage);
      socket.off('chat:read:updated', onReadUpdated);
      socket.off('chat:typing', onTyping);
      socket.off('chat:status:updated', onConvUpdate);
      socket.off('chat:assignment:updated', onConvUpdate);
    };
  }, [isAuthenticated, token, conversation?.id, muted, open, mergeMessages, scrollToBottom]);

  // Adaptive polling fallback (ensures real-time updates on Vercel Serverless where WS isn't persistent)
  useEffect(() => {
    if (!isAuthenticated || !token) return;
    if (socketConnected) return;

    const intervalMs = open ? 3500 : 12000;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        if (open && conversation?.id) {
          const data = await fetchConversationMessages(conversation.id, { limit: 30 });
          if (data?.messages?.length) {
            mergeMessages(data.messages);
          }
          const conv = await fetchMyConversation(portal);
          if (conv) {
            setConversation(conv);
            if (!open) setUnreadCount(conv.customerUnreadCount || 0);
          }
        } else {
          const conv = await fetchMyConversation(portal);
          if (conv) {
            setConversation(conv);
            setUnreadCount(conv.customerUnreadCount || 0);
          }
        }
      } catch {
        // silent retry on next tick
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isAuthenticated, token, socketConnected, open, conversation?.id, portal, mergeMessages]);

  // Prevent background scrolling when mobile full-screen chat is open
  useEffect(() => {
    if (!open || window.innerWidth >= 640) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const handleLoadOlder = async () => {
    if (!conversation?.id || !nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const data = await fetchConversationMessages(conversation.id, {
        cursor: nextCursor,
        limit: 40,
      });
      if (data?.messages) {
        mergeMessages(data.messages);
        setHasMore(Boolean(data.hasMore));
        setNextCursor(data.nextCursor || null);
      }
    } finally {
      setLoadingOlder(false);
    }
  };

  const clearPendingAttachment = useCallback(() => {
    setPendingAttachment((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (pendingAttachment?.previewUrl) URL.revokeObjectURL(pendingAttachment.previewUrl);
    };
  }, [pendingAttachment]);

  const handleSend = async (e) => {
    if (e) e.preventDefault();
    if (!conversation?.id || sending || uploading) return;
    const text = input.trim();
    const attachmentToSend = pendingAttachment;
    if (!text && !attachmentToSend) return;

    setError('');
    setSending(true);

    let uploadedAttachment = null;
    if (attachmentToSend?.file) {
      setUploading(true);
      try {
        uploadedAttachment = await uploadChatAttachment(conversation.id, attachmentToSend.file);
        if (!uploadedAttachment?.url) {
          throw new Error('Could not upload attachment.');
        }
      } catch (err) {
        // Keep selected image in preview so the user can retry
        setError(err.response?.data?.message || err.message || 'Could not upload attachment. Please try again.');
        setUploading(false);
        setSending(false);
        return;
      } finally {
        setUploading(false);
      }
    }

    const clientMessageId = createClientMessageId();
    const optimistic = {
      id: `tmp-${clientMessageId}`,
      conversationId: conversation.id,
      senderId: user?.id,
      senderRole: 'CUSTOMER',
      senderRoleLabel: 'You',
      senderName: user?.name || 'You',
      senderAvatar: user?.avatar || null,
      messageType: uploadedAttachment ? 'ATTACHMENT' : 'TEXT',
      message: text,
      attachmentUrl: uploadedAttachment?.url || null,
      attachmentName: uploadedAttachment?.name || null,
      attachmentType: uploadedAttachment?.type || null,
      attachmentSize: uploadedAttachment?.size || null,
      clientMessageId,
      isReadByStaff: false,
      createdAt: new Date().toISOString(),
      _optimistic: true,
    };

    setMessages((prev) => [...prev, optimistic]);
    setInput('');
    scrollToBottom();

    try {
      const data = await sendChatMessageApi(conversation.id, {
        message: text,
        attachment: uploadedAttachment,
        clientMessageId,
      });
      if (data?.message) {
        mergeMessages([data.message]);
      }
      if (data?.conversation) {
        setConversation(data.conversation);
      }
      // Clear preview only after successful send
      if (attachmentToSend) clearPendingAttachment();
      scrollToBottom();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.clientMessageId !== clientMessageId));
      setInput(text);
      setError(err.response?.data?.message || 'Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !conversation?.id) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Attachment size must be 5 MB or less.');
      return;
    }
    setError('');
    const isImage = file.type?.startsWith('image/');
    const previewUrl = isImage ? URL.createObjectURL(file) : null;
    setPendingAttachment((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return {
        file,
        name: file.name,
        type: file.type,
        size: file.size,
        isImage,
        previewUrl,
      };
    });
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
    const socket = getSupportSocket(token);
    if (socket?.connected && conversation?.id) {
      socket.emit('chat:typing', { conversationId: conversation.id, isTyping: true });
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('chat:typing', { conversationId: conversation.id, isTyping: false });
      }, 1500);
    }
  };

  const content = (
    <>
      {/* Floating Scroll Controls (↑ / ↓) stacked directly above Live Chat Launcher */}
      {!open && (
        <div
          className="fixed right-4 lg:right-5 bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.9rem))] lg:bottom-5 z-40 flex flex-col items-center gap-2.5"
        >
          <ScrollNavigationButtons />
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Chat with Support"
            title="Chat with Support"
            className="group relative rounded-full bg-gradient-to-br from-rose-600 via-pink-600 to-amber-500 text-white shadow-[0_10px_28px_-6px_rgba(225,29,72,0.55)] hover:shadow-[0_14px_32px_-6px_rgba(225,29,72,0.7)] flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 ring-2 ring-amber-200/70"
            style={{ width: '52px', height: '52px' }}
          >
            <MessageSquareHeart size={24} className="transition-transform group-hover:scale-110" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-amber-400 text-gray-900 text-[10px] font-black flex items-center justify-center shadow ring-2 ring-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Live Chat Window */}
      {open && (
        <div className="cm-chat-window-enter fixed inset-0 sm:inset-auto sm:bottom-5 sm:right-5 z-[70] sm:w-[390px] sm:h-[580px] sm:max-h-[calc(100dvh-2.5rem)] flex flex-col bg-white sm:rounded-3xl shadow-2xl border border-rose-100 overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-rose-700 via-pink-600 to-amber-600 text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="shrink-0">
                <ClothMartLogo variant="mark" size="xs" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black tracking-tight leading-tight truncate">
                  ClothMart Live Support
                </h3>
                <p className="text-[11px] text-rose-100 flex items-center gap-1.5 truncate">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      socketConnected ? 'bg-emerald-300' : 'bg-amber-200'
                    }`}
                  />
                  {conversation?.assignedModerator
                    ? `${conversation.assignedModerator.name} · ${conversation.assignedModerator.supportRoleLabel}`
                    : 'Private Customer Support'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute chat notifications' : 'Mute chat notifications'}
                className="p-1.5 rounded-xl hover:bg-white/15 transition"
              >
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close live chat"
                className="p-1.5 rounded-xl hover:bg-white/15 transition"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Unauthenticated Guest State */}
          {!isAuthenticated ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4 bg-gradient-to-b from-rose-50/50 to-white">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center text-rose-600 shadow-inner">
                <ShieldCheck size={32} />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-base font-black text-gray-900">Start a Private Support Chat</h4>
                <p className="text-xs text-gray-600 leading-relaxed max-w-[260px] mx-auto">
                  Log in or create a ClothMart account to message our Main Admin and Support Moderators privately and keep your full chat history.
                </p>
              </div>
              <div className="w-full max-w-[240px] space-y-2.5 pt-1">
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white text-xs font-bold shadow-sm transition"
                >
                  <LogIn size={15} /> Log In to Chat
                </Link>
                <Link
                  to="/register"
                  onClick={() => setOpen(false)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold transition"
                >
                  <UserPlus size={15} /> Create Account
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Reconnection Banner */}
              {!socketConnected && !loading && (
                <div className="bg-amber-50 border-b border-amber-100 px-3 py-1.5 text-[11px] text-amber-800 flex items-center gap-1.5 shrink-0">
                  <WifiOff size={12} className="shrink-0" />
                  <span>Live sync active via secure connection</span>
                </div>
              )}

              {/* Messages List */}
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-3.5 space-y-3 bg-gradient-to-b from-rose-50/30 via-white to-gray-50/40">
                {hasMore && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={handleLoadOlder}
                      disabled={loadingOlder}
                      className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 px-3 py-1 rounded-full bg-rose-50 border border-rose-100"
                    >
                      {loadingOlder ? 'Loading...' : 'Load older messages'}
                    </button>
                  </div>
                )}

                {loading ? (
                  <div className="h-full flex flex-col items-center justify-center text-gray-400 gap-2">
                    <Loader2 size={22} className="animate-spin text-rose-500" />
                    <span className="text-xs font-medium">Opening your private chat...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4 space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
                      <MessageSquareHeart size={24} />
                    </div>
                    <p className="text-sm font-bold text-gray-800">Hello, {user?.name || 'there'}!</p>
                    <p className="text-xs text-gray-500 leading-relaxed max-w-[240px]">
                      Send us a message about sizing, orders, wholesale inquiries, or delivery. Our team will reply right here.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderRole === 'CUSTOMER' || msg.senderId === user?.id;
                    const isImageAttachment = msg.attachmentType?.startsWith('image/');
                    return (
                      <div
                        key={msg.clientMessageId || msg.id}
                        className={`flex gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isMine && (
                          <Avatar
                            name={msg.senderName}
                            src={msg.senderAvatar}
                            role={msg.senderRole}
                          />
                        )}
                        <div className={`max-w-[78%] space-y-0.5 ${isMine ? 'items-end flex flex-col' : ''}`}>
                          {!isMine && (
                            <div className="flex items-center gap-1.5 px-1">
                              <span className="text-[11px] font-bold text-gray-800">
                                {msg.senderName}
                              </span>
                              <span
                                className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full ${
                                  msg.senderRole === 'MAIN_ADMIN'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-rose-100 text-rose-700'
                                }`}
                              >
                                {msg.senderRoleLabel || (msg.senderRole === 'MAIN_ADMIN' ? 'Main Admin' : 'Support Moderator')}
                              </span>
                            </div>
                          )}

                          {/* Clean borderless image attachment (no bubble frame, border, outline, or shadow) */}
                          {msg.attachmentUrl && isImageAttachment && (
                            <a
                              href={resolveMediaUrl(msg.attachmentUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="block rounded-xl overflow-hidden bg-transparent border-0 outline-none shadow-none p-0"
                            >
                              <img
                                src={resolveMediaUrl(msg.attachmentUrl)}
                                alt={msg.attachmentName || 'Attachment'}
                                className="block max-w-full max-h-60 w-auto h-auto object-contain rounded-xl border-0 outline-none shadow-none"
                              />
                            </a>
                          )}

                          {/* Text message or non-image document bubble */}
                          {(msg.message || (msg.attachmentUrl && !isImageAttachment)) && (
                            <div
                              className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
                                isMine
                                  ? 'bg-gradient-to-br from-rose-600 to-pink-600 text-white rounded-br-md'
                                  : 'bg-white text-gray-800 border border-gray-100 rounded-bl-md'
                              }`}
                            >
                              {msg.attachmentUrl && !isImageAttachment && (
                                <div className={msg.message ? 'mb-1.5' : ''}>
                                  <a
                                    href={resolveMediaUrl(msg.attachmentUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={`flex items-center gap-2 p-2 rounded-xl text-[11px] font-semibold ${
                                      isMine
                                        ? 'bg-white/15 hover:bg-white/25 text-white'
                                        : 'bg-gray-50 hover:bg-gray-100 text-gray-800'
                                    }`}
                                  >
                                    <FileText size={14} className="shrink-0" />
                                    <span className="truncate flex-1">{msg.attachmentName || 'Document'}</span>
                                    <Download size={13} className="shrink-0" />
                                  </a>
                                </div>
                              )}
                              {msg.message && <p className="whitespace-pre-wrap break-words">{msg.message}</p>}
                            </div>
                          )}

                          <div className={`flex items-center gap-1 px-1 text-[10px] text-gray-400`}>
                            <span>{formatTime(msg.createdAt)}</span>
                            {isMine && (
                              msg._optimistic ? (
                                <Clock size={11} className="text-gray-300" />
                              ) : msg.isReadByStaff ? (
                                <CheckCheck size={12} className="text-rose-500" title="Read" />
                              ) : (
                                <Check size={12} className="text-gray-400" title="Sent" />
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                {staffTyping && (
                  <div className="flex items-center gap-2 text-[11px] text-rose-600 font-medium px-1">
                    <span className="flex gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce" />
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce [animation-delay:120ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-bounce [animation-delay:240ms]" />
                    </span>
                    <span>{staffTyping} is typing...</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {error && (
                <div className="px-3.5 py-2 bg-red-50 border-t border-red-100 text-[11px] text-red-700 font-medium shrink-0">
                  {error}
                </div>
              )}

              {/* Pending Attachment Preview (not uploaded/sent until user clicks Send) */}
              {pendingAttachment && (
                <div className="px-3 py-2 bg-rose-50/70 border-t border-rose-100 flex items-center gap-2.5 shrink-0">
                  {pendingAttachment.isImage && pendingAttachment.previewUrl ? (
                    <img
                      src={pendingAttachment.previewUrl}
                      alt={pendingAttachment.name}
                      className="h-12 w-auto max-w-[72px] object-contain rounded-lg border-0 outline-none shadow-none shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center text-rose-600 shrink-0">
                      <FileText size={18} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-gray-800 truncate">{pendingAttachment.name}</p>
                    <p className="text-[10px] text-gray-500">
                      {uploading ? 'Uploading...' : `${(pendingAttachment.size / 1024).toFixed(1)} KB · Ready to send`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearPendingAttachment}
                    disabled={sending || uploading}
                    aria-label="Remove selected attachment"
                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-white transition shrink-0 disabled:opacity-50"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              {/* Input Bar */}
              <form
                onSubmit={handleSend}
                className="p-2.5 bg-white border-t border-gray-100 flex items-end gap-2 shrink-0"
                style={{ paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))' }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.doc,.docx"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sending || uploading || !conversation?.id}
                  aria-label="Attach file"
                  className="p-2.5 rounded-xl text-gray-500 hover:text-rose-600 hover:bg-rose-50 transition shrink-0 disabled:opacity-50"
                >
                  <Paperclip size={18} />
                </button>
                <textarea
                  rows={1}
                  value={input}
                  onChange={handleInputChange}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={pendingAttachment ? 'Add a caption (optional)...' : 'Type your message...'}
                  className="flex-1 resize-none max-h-24 py-2.5 px-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-rose-400 focus:outline-none text-xs text-gray-900"
                />
                <button
                  type="submit"
                  disabled={sending || uploading || (!input.trim() && !pendingAttachment) || !conversation?.id}
                  aria-label="Send message"
                  className="p-2.5 rounded-xl bg-gradient-to-br from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white shadow-sm transition shrink-0 disabled:opacity-50"
                >
                  {sending || uploading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );

  if (typeof document === 'undefined') return content;
  return createPortal(content, document.body);
}
