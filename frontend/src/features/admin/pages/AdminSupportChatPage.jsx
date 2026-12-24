// frontend/src/features/admin/pages/AdminSupportChatPage.jsx
// Multi-Admin & Moderator Real-Time Support Chat Inbox inside the ClothMart Admin Dashboard.

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  Send,
  Paperclip,
  ArrowLeft,
  UserCheck,
  CheckCheck,
  Check,
  Clock,
  ShieldCheck,
  Lock,
  Volume2,
  VolumeX,
  FileText,
  Download,
  RefreshCw,
  Loader2,
  MessageSquareHeart,
  Users,
  X,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import {
  assignConversationApi,
  claimConversationApi,
  createClientMessageId,
  fetchConversationMessages,
  fetchStaffConversations,
  fetchStaffUnreadSummary,
  fetchSupportStaff,
  getSupportSocket,
  markConversationReadApi,
  playSupportNotificationSound,
  resolveMediaUrl,
  sendChatMessageApi,
  updateConversationStatusApi,
  updateStaffPermission,
  uploadChatAttachment,
} from '../../../services/supportChatService.js';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'unassigned', label: 'Unassigned' },
  { key: 'assigned_to_me', label: 'Assigned to Me' },
  { key: 'open', label: 'Open' },
  { key: 'pending', label: 'Pending' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Closed' },
];

const STATUS_BADGE = {
  OPEN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  RESOLVED: 'bg-blue-50 text-blue-700 border-blue-200',
  CLOSED: 'bg-gray-100 text-gray-600 border-gray-200',
};

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function Avatar({ name, src, role = 'CUSTOMER', isOnline = false, size = 'md' }) {
  const dim = size === 'sm' ? 'w-7 h-7 text-[11px]' : size === 'lg' ? 'w-10 h-10 text-sm' : 'w-9 h-9 text-xs';
  const bg =
    role === 'MAIN_ADMIN'
      ? 'bg-gradient-to-br from-amber-500 to-rose-600 text-white'
      : role === 'MODERATOR'
        ? 'bg-gradient-to-br from-rose-500 to-pink-600 text-white'
        : 'bg-rose-100 text-rose-700';

  return (
    <div className="relative shrink-0">
      {src ? (
        <img
          src={resolveMediaUrl(src)}
          alt={name || 'User'}
          className={`${dim} rounded-full object-cover border border-white shadow-sm`}
        />
      ) : (
        <div className={`${dim} ${bg} rounded-full flex items-center justify-center font-bold shadow-sm`}>
          {(name || '?').charAt(0).toUpperCase()}
        </div>
      )}
      {isOnline && (
        <span
          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
          title="Online"
        />
      )}
    </div>
  );
}

export default function AdminSupportChatPage() {
  const { user, token, isSuperAdmin } = useAuth();

  const [conversations, setConversations] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [summary, setSummary] = useState({ totalUnreadMessages: 0, unassignedOpen: 0, assignedToMe: 0 });
  const [staffList, setStaffList] = useState([]);
  const [filter, setFilter] = useState('all');
  const [portalFilter, setPortalFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(true);

  const [selectedId, setSelectedId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [input, setInput] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState(null);
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [customerTyping, setCustomerTyping] = useState(null);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('clothmart_staff_chat_muted') === '1';
    } catch {
      return false;
    }
  });

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const lastNotifiedRef = useRef(null);

  const selectedConv = conversations.find((c) => c.id === selectedId) || null;

  const scrollToBottom = useCallback((smooth = true) => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    });
  }, []);

  const flashFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3000);
  };

  const mergeMessages = useCallback((incoming) => {
    setMessages((prev) => {
      const map = new Map();
      for (const m of prev) {
        map.set(m.clientMessageId || `id:${m.id}`, m);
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

  const loadConversations = useCallback(async ({ page = 1, append = false, silent = false } = {}) => {
    if (!silent) setLoadingList(true);
    setError('');
    try {
      const [listData, sumData] = await Promise.all([
        fetchStaffConversations({ filter, search, portal: portalFilter, page, limit: 30 }),
        fetchStaffUnreadSummary(),
      ]);
      if (listData?.conversations) {
        setConversations((prev) =>
          append
            ? [...prev, ...listData.conversations.filter((nc) => !prev.some((p) => p.id === nc.id))]
            : listData.conversations
        );
        setPagination(listData.pagination || { page: 1, pages: 1, total: 0 });
      }
      if (sumData) setSummary(sumData);
    } catch (err) {
      if (!silent) {
        setError(err.response?.data?.message || 'Unable to load support conversations.');
      }
    } finally {
      if (!silent) setLoadingList(false);
    }
  }, [filter, search, portalFilter]);

  const loadStaff = useCallback(async () => {
    try {
      const data = await fetchSupportStaff();
      setStaffList(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      loadConversations({ page: 1 });
    }, 180);
    return () => clearTimeout(t);
  }, [loadConversations]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  // Load messages when a conversation is selected
  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      setHasMore(false);
      setNextCursor(null);
      return;
    }
    let active = true;
    setLoadingMessages(true);
    setCustomerTyping(null);
    fetchConversationMessages(selectedId, { limit: 50 })
      .then((data) => {
        if (!active) return;
        setMessages(data?.messages || []);
        setHasMore(Boolean(data?.hasMore));
        setNextCursor(data?.nextCursor || null);
        scrollToBottom(false);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Failed to load messages.');
      })
      .finally(() => {
        if (active) setLoadingMessages(false);
      });

    markConversationReadApi(selectedId)
      .then(() => {
        setConversations((prev) =>
          prev.map((c) => (c.id === selectedId ? { ...c, staffUnreadCount: 0, unreadCount: 0 } : c))
        );
        fetchStaffUnreadSummary().then((s) => s && setSummary(s)).catch(() => {});
        const sock = getSupportSocket(token);
        sock?.emit('chat:read', { conversationId: selectedId });
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [selectedId, token, scrollToBottom]);

  // Real-time Socket.IO subscription
  useEffect(() => {
    if (!token) return;
    const socket = getSupportSocket(token);
    if (!socket) return;

    const onConnect = () => {
      setSocketConnected(true);
      if (selectedId) socket.emit('chat:join', { conversationId: selectedId });
    };
    const onDisconnect = () => setSocketConnected(false);

    const onConversationUpdated = ({ conversation, latestMessage }) => {
      if (!conversation) return;
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === conversation.id);
        const next = exists
          ? prev.map((c) => (c.id === conversation.id ? conversation : c))
          : [conversation, ...prev];
        return next.sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt));
      });

      if (latestMessage && latestMessage.senderRole === 'CUSTOMER' && lastNotifiedRef.current !== latestMessage.id) {
        lastNotifiedRef.current = latestMessage.id;
        if (!muted) playSupportNotificationSound();
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
          new Notification(`New message from ${latestMessage.senderName}`, {
            body: latestMessage.message || 'Sent an attachment',
          });
        }
      }

      if (latestMessage && latestMessage.conversationId === selectedId) {
        mergeMessages([latestMessage]);
        scrollToBottom();
        if (latestMessage.senderRole === 'CUSTOMER') {
          markConversationReadApi(selectedId).catch(() => {});
        }
      }

      fetchStaffUnreadSummary().then((s) => s && setSummary(s)).catch(() => {});
    };

    const onNewMessage = ({ message, conversation }) => {
      if (!message) return;
      if (conversation) {
        setConversations((prev) =>
          prev
            .map((c) => (c.id === conversation.id ? conversation : c))
            .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))
        );
      }
      if (message.conversationId === selectedId) {
        mergeMessages([message]);
        scrollToBottom();
      }
    };

    const onTyping = ({ conversationId, name, isStaff, isTyping }) => {
      if (conversationId !== selectedId || isStaff) return;
      setCustomerTyping(isTyping ? name || 'Customer' : null);
    };

    const onPresence = ({ userId, isOnline, isStaff }) => {
      if (isStaff) {
        setStaffList((prev) => prev.map((s) => (s.id === userId ? { ...s, isOnline } : s)));
      }
      setConversations((prev) =>
        prev.map((c) => ({
          ...c,
          customer: c.customer?.id === userId ? { ...c.customer, isOnline } : c.customer,
          assignedModerator:
            c.assignedModerator?.id === userId
              ? { ...c.assignedModerator, isOnline }
              : c.assignedModerator,
        }))
      );
    };

    const onReadUpdated = ({ conversationId, readerRole, readAt }) => {
      if (conversationId === selectedId && readerRole === 'CUSTOMER') {
        setMessages((prev) =>
          prev.map((m) => (m.isReadByCustomer ? m : { ...m, isReadByCustomer: true, readByCustomerAt: readAt }))
        );
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('chat:conversation:updated', onConversationUpdated);
    socket.on('chat:assignment:updated', onConversationUpdated);
    socket.on('chat:status:updated', onConversationUpdated);
    socket.on('chat:message:new', onNewMessage);
    socket.on('chat:typing', onTyping);
    socket.on('chat:presence', onPresence);
    socket.on('chat:read:updated', onReadUpdated);

    if (socket.connected) {
      setSocketConnected(true);
      if (selectedId) socket.emit('chat:join', { conversationId: selectedId });
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('chat:conversation:updated', onConversationUpdated);
      socket.off('chat:assignment:updated', onConversationUpdated);
      socket.off('chat:status:updated', onConversationUpdated);
      socket.off('chat:message:new', onNewMessage);
      socket.off('chat:typing', onTyping);
      socket.off('chat:presence', onPresence);
      socket.off('chat:read:updated', onReadUpdated);
    };
  }, [token, selectedId, muted, mergeMessages, scrollToBottom]);

  // Adaptive REST polling fallback when Socket.IO is unavailable (e.g. Vercel Serverless)
  useEffect(() => {
    if (socketConnected) return;
    const timer = setInterval(() => {
      if (document.hidden) return;
      loadConversations({ page: 1, silent: true });
      if (selectedId) {
        fetchConversationMessages(selectedId, { limit: 30 })
          .then((data) => {
            if (data?.messages?.length) mergeMessages(data.messages);
          })
          .catch(() => {});
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [socketConnected, selectedId, loadConversations, mergeMessages]);

  const handleLoadOlder = async () => {
    if (!selectedId || !nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const data = await fetchConversationMessages(selectedId, { cursor: nextCursor, limit: 40 });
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
    if (!selectedId || sending || uploading) return;
    const text = input.trim();
    const attachmentToSend = pendingAttachment;
    if (!text && !attachmentToSend) return;

    setError('');
    setSending(true);

    let uploadedAttachment = null;
    if (attachmentToSend?.file) {
      setUploading(true);
      try {
        uploadedAttachment = await uploadChatAttachment(selectedId, attachmentToSend.file);
        if (!uploadedAttachment?.url) {
          throw new Error('Failed to upload attachment.');
        }
      } catch (err) {
        // Keep selected image in preview so admin/moderator can retry
        setError(err.response?.data?.message || err.message || 'Failed to upload attachment. Please try again.');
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
      conversationId: selectedId,
      senderId: user?.id,
      senderRole: isSuperAdmin ? 'MAIN_ADMIN' : 'MODERATOR',
      senderRoleLabel: isSuperAdmin ? 'Main Admin' : 'Support Moderator',
      senderName: user?.name || 'Support',
      senderAvatar: user?.avatar || null,
      messageType: uploadedAttachment ? 'ATTACHMENT' : 'TEXT',
      message: text,
      attachmentUrl: uploadedAttachment?.url || null,
      attachmentName: uploadedAttachment?.name || null,
      attachmentType: uploadedAttachment?.type || null,
      attachmentSize: uploadedAttachment?.size || null,
      clientMessageId,
      isInternalNote,
      isReadByCustomer: false,
      createdAt: new Date().toISOString(),
      _optimistic: true,
    };

    setMessages((prev) => [...prev, optimistic]);
    setInput('');
    scrollToBottom();

    try {
      const data = await sendChatMessageApi(selectedId, {
        message: text,
        attachment: uploadedAttachment,
        clientMessageId,
        isInternalNote,
      });
      if (data?.message) mergeMessages([data.message]);
      if (data?.conversation) {
        setConversations((prev) =>
          prev
            .map((c) => (c.id === data.conversation.id ? data.conversation : c))
            .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt))
        );
      }
      // Clear preview only after successful send
      if (attachmentToSend) clearPendingAttachment();
      setIsInternalNote(false);
      scrollToBottom();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.clientMessageId !== clientMessageId));
      setInput(text);
      setError(err.response?.data?.message || 'Failed to send reply.');
    } finally {
      setSending(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedId) return;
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

  const handleClaim = async () => {
    if (!selectedId) return;
    try {
      const updated = await claimConversationApi(selectedId);
      setConversations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      flashFeedback('Conversation claimed.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not claim conversation.');
    }
  };

  const handleAssign = async (moderatorId) => {
    if (!selectedId || !isSuperAdmin) return;
    try {
      const updated = await assignConversationApi(selectedId, moderatorId || null);
      setConversations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      flashFeedback('Assignment updated.');
      loadStaff();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not assign conversation.');
    }
  };

  const handleStatusChange = async (status) => {
    if (!selectedId) return;
    try {
      const updated = await updateConversationStatusApi(selectedId, status);
      setConversations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      flashFeedback(`Marked as ${status}.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update status.');
    }
  };

  const handleTogglePermission = async (staffMember) => {
    try {
      await updateStaffPermission(staffMember.id, !staffMember.canAccessSupportChat);
      await loadStaff();
      flashFeedback(`${staffMember.name}'s support access updated.`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update permission.');
    }
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('clothmart_staff_chat_muted', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleInputChange = (e) => {
    setInput(e.target.value);
    const socket = getSupportSocket(token);
    if (socket?.connected && selectedId && !isInternalNote) {
      socket.emit('chat:typing', { conversationId: selectedId, isTyping: true });
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('chat:typing', { conversationId: selectedId, isTyping: false });
      }, 1500);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
            <MessageSquareHeart size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-black text-gray-900">Support Chat Inbox</h1>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  socketConnected
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {socketConnected ? <Wifi size={10} /> : <WifiOff size={10} />}
                {socketConnected ? 'Real-Time Live' : 'Auto-Sync Mode'}
              </span>
            </div>
            <p className="text-[11px] text-gray-500">
              {summary.totalUnreadMessages} unread · {summary.unassignedOpen} unassigned · {summary.assignedToMe} assigned to you
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStaffModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-gray-200 text-gray-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
          >
            <Users size={14} /> Support Team ({staffList.filter((s) => s.isActive && s.canAccessSupportChat).length})
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50"
            title={muted ? 'Unmute notifications' : 'Mute notifications'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button
            type="button"
            onClick={() => loadConversations({ page: 1 })}
            className="p-2 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50"
            title="Refresh inbox"
          >
            <RefreshCw size={15} />
          </button>
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          {feedback}
        </div>
      )}
      {error && (
        <div className="px-4 py-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}><X size={14} /></button>
        </div>
      )}

      {/* Main Split Inbox */}
      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100dvh-14.5rem)] min-h-[520px]">
        {/* Left Sidebar: Conversation List */}
        <div
          className={`lg:col-span-4 border-r border-gray-100 flex flex-col min-h-0 ${
            selectedId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3 border-b border-gray-100 space-y-2.5 shrink-0">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer name, email, phone..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-rose-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                    filter === f.key
                      ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 text-[10px] font-bold">
              {['ALL', 'RETAIL', 'WHOLESALE'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPortalFilter(p)}
                  className={`px-2 py-0.5 rounded-md border transition ${
                    portalFilter === p
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-transparent text-gray-500 hover:bg-gray-100'
                  }`}
                >
                  {p === 'ALL' ? 'All Portals' : p}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-gray-50">
            {loadingList ? (
              <div className="py-16 flex flex-col items-center justify-center gap-1.5" role="status" aria-label="Loading conversations">
                <span className="text-lg font-black tracking-tight animate-pulse select-none">
                  <span className="text-[#EA6A1A]">Cloth</span>
                  <span className="text-[#1E4F91]">Mart</span>
                </span>
                <span className="text-xs text-gray-400">Loading conversations...</span>
              </div>
            ) : conversations.length === 0 ? (
              <div className="py-16 px-6 text-center text-gray-400 space-y-1">
                <MessageSquareHeart size={28} className="mx-auto text-gray-300" />
                <p className="text-xs font-bold text-gray-600">No conversations found</p>
                <p className="text-[11px]">New customer messages will appear here automatically.</p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className={`w-full p-3.5 text-left flex items-start gap-2.5 transition ${
                      isSelected
                        ? 'bg-rose-50/80 border-l-4 border-l-rose-600'
                        : 'hover:bg-gray-50 border-l-4 border-l-transparent'
                    }`}
                  >
                    <Avatar
                      name={conv.customer?.name}
                      src={conv.customer?.avatar}
                      isOnline={conv.customer?.isOnline}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-gray-900 truncate">
                          {conv.customer?.name || 'Customer'}
                        </span>
                        <span className="text-[10px] text-gray-400 shrink-0">
                          {formatTime(conv.lastMessageAt)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-[11px] text-gray-500 truncate">
                          {conv.lastMessagePreview || 'No messages yet'}
                        </p>
                        {conv.staffUnreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                            {conv.staffUnreadCount > 99 ? '99+' : conv.staffUnreadCount}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                            STATUS_BADGE[conv.status] || STATUS_BADGE.OPEN
                          }`}
                        >
                          {conv.status}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                            conv.portal === 'WHOLESALE'
                              ? 'bg-purple-50 text-purple-700'
                              : 'bg-pink-50 text-pink-700'
                          }`}
                        >
                          {conv.portal}
                        </span>
                        {conv.assignedModerator ? (
                          <span className="text-[9px] font-semibold text-gray-500 truncate max-w-[120px]">
                            → {conv.assignedModerator.name}
                          </span>
                        ) : (
                          <span className="text-[9px] font-semibold text-amber-600">Unassigned</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}

            {pagination.page < pagination.pages && (
              <div className="p-3 text-center">
                <button
                  type="button"
                  onClick={() => loadConversations({ page: pagination.page + 1, append: true })}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700"
                >
                  Load more conversations
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Panel: Active Conversation */}
        <div
          className={`lg:col-span-8 flex flex-col min-h-0 ${
            !selectedId ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {!selectedConv ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-gray-50/50 space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center">
                <MessageSquareHeart size={28} />
              </div>
              <h3 className="text-sm font-black text-gray-800">Select a conversation</h3>
              <p className="text-xs text-gray-500 max-w-xs">
                Choose any customer thread from the sidebar to read history, assign moderators, or reply in real time.
              </p>
            </div>
          ) : (
            <>
              {/* Active Conversation Header */}
              <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2 bg-white shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
                    aria-label="Back to conversations"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <Avatar
                    name={selectedConv.customer?.name}
                    src={selectedConv.customer?.avatar}
                    isOnline={selectedConv.customer?.isOnline}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="text-sm font-black text-gray-900 truncate">
                        {selectedConv.customer?.name}
                      </h2>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                          selectedConv.portal === 'WHOLESALE'
                            ? 'bg-purple-100 text-purple-700'
                            : 'bg-pink-100 text-pink-700'
                        }`}
                      >
                        {selectedConv.portal}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 truncate">
                      {selectedConv.customer?.email}
                      {selectedConv.customer?.businessName ? ` · ${selectedConv.customer.businessName}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Assignment Controls */}
                  {isSuperAdmin ? (
                    <select
                      value={selectedConv.assignedModeratorId || ''}
                      onChange={(e) => handleAssign(e.target.value)}
                      className="text-[11px] font-semibold border border-gray-200 rounded-xl px-2.5 py-1.5 bg-gray-50 focus:bg-white focus:border-rose-400 focus:outline-none"
                      aria-label="Assign moderator"
                    >
                      <option value="">Unassigned</option>
                      {staffList
                        .filter((s) => s.isActive && s.canAccessSupportChat)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.supportRoleLabel})
                          </option>
                        ))}
                    </select>
                  ) : !selectedConv.assignedModeratorId ? (
                    <button
                      type="button"
                      onClick={handleClaim}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition"
                    >
                      <UserCheck size={13} /> Claim
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-xl">
                      Assigned: {selectedConv.assignedModerator?.name}
                    </span>
                  )}

                  {/* Status Buttons */}
                  {selectedConv.status !== 'RESOLVED' && selectedConv.status !== 'CLOSED' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('RESOLVED')}
                      className="px-2.5 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold transition"
                    >
                      Resolve
                    </button>
                  )}
                  {selectedConv.status === 'OPEN' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('PENDING')}
                      className="px-2.5 py-1.5 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold transition"
                    >
                      Pending
                    </button>
                  )}
                  {(selectedConv.status === 'RESOLVED' || selectedConv.status === 'CLOSED') && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('OPEN')}
                      className="px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold transition"
                    >
                      Reopen
                    </button>
                  )}
                  {isSuperAdmin && selectedConv.status !== 'CLOSED' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('CLOSED')}
                      className="px-2.5 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-100 text-gray-700 text-[11px] font-bold transition"
                    >
                      Close
                    </button>
                  )}
                </div>
              </div>

              {/* Messages Stream */}
              <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-gray-50/70 to-white">
                {hasMore && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={handleLoadOlder}
                      disabled={loadingOlder}
                      className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-3 py-1 rounded-full border border-rose-100"
                    >
                      {loadingOlder ? 'Loading...' : 'Load older messages'}
                    </button>
                  </div>
                )}

                {loadingMessages ? (
                  <div className="h-full flex flex-col items-center justify-center gap-1.5" role="status" aria-label="Loading message history">
                    <span className="text-lg font-black tracking-tight animate-pulse select-none">
                      <span className="text-[#EA6A1A]">Cloth</span>
                      <span className="text-[#1E4F91]">Mart</span>
                    </span>
                    <span className="text-xs text-gray-400">Loading message history...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-gray-400">
                    No messages in this conversation yet.
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isStaffMsg = msg.senderRole !== 'CUSTOMER';
                    const isImage = msg.attachmentType?.startsWith('image/');
                    return (
                      <div
                        key={msg.clientMessageId || msg.id}
                        className={`flex gap-2.5 ${isStaffMsg ? 'justify-end' : 'justify-start'}`}
                      >
                        {!isStaffMsg && (
                          <Avatar name={msg.senderName} src={msg.senderAvatar} role="CUSTOMER" size="sm" />
                        )}
                        <div className={`max-w-[76%] ${isStaffMsg ? 'flex flex-col items-end' : ''}`}>
                          <div className="flex items-center gap-1.5 mb-0.5 px-1">
                            <span className="text-[11px] font-bold text-gray-800">{msg.senderName}</span>
                            <span
                              className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                                msg.isInternalNote
                                  ? 'bg-amber-200 text-amber-900'
                                  : msg.senderRole === 'MAIN_ADMIN'
                                    ? 'bg-amber-100 text-amber-800'
                                    : msg.senderRole === 'MODERATOR'
                                      ? 'bg-rose-100 text-rose-700'
                                      : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {msg.isInternalNote ? 'Internal Note' : msg.senderRoleLabel}
                            </span>
                          </div>

                          {/* Clean borderless image attachment (no bubble frame, border, outline, or shadow) */}
                          {msg.attachmentUrl && isImage && (
                            <a
                              href={resolveMediaUrl(msg.attachmentUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="block rounded-xl overflow-hidden bg-transparent border-0 outline-none shadow-none p-0 mb-1"
                            >
                              <img
                                src={resolveMediaUrl(msg.attachmentUrl)}
                                alt={msg.attachmentName || 'Attachment'}
                                className="block max-w-full max-h-64 w-auto h-auto object-contain rounded-xl border-0 outline-none shadow-none"
                              />
                            </a>
                          )}

                          {/* Text message or non-image document bubble */}
                          {(msg.message || (msg.attachmentUrl && !isImage)) && (
                            <div
                              className={`rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
                                msg.isInternalNote
                                  ? 'bg-amber-50 border border-amber-300 text-amber-950 rounded-br-md'
                                  : isStaffMsg
                                    ? 'bg-gradient-to-br from-rose-600 to-pink-600 text-white rounded-br-md'
                                    : 'bg-white border border-gray-200 text-gray-800 rounded-bl-md'
                              }`}
                            >
                              {msg.attachmentUrl && !isImage && (
                                <div className={msg.message ? 'mb-1.5' : ''}>
                                  <a
                                    href={resolveMediaUrl(msg.attachmentUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className={`flex items-center gap-2 p-2 rounded-xl text-[11px] font-semibold ${
                                      isStaffMsg && !msg.isInternalNote
                                        ? 'bg-white/15 hover:bg-white/25 text-white'
                                        : 'bg-gray-50 hover:bg-gray-100 text-gray-800'
                                    }`}
                                  >
                                    <FileText size={14} className="shrink-0" />
                                    <span className="truncate flex-1">{msg.attachmentName || 'File'}</span>
                                    <Download size={13} className="shrink-0" />
                                  </a>
                                </div>
                              )}
                              {msg.message && <p className="whitespace-pre-wrap break-words">{msg.message}</p>}
                            </div>
                          )}

                          <div className="flex items-center gap-1 mt-0.5 px-1 text-[10px] text-gray-400">
                            <span>{formatTime(msg.createdAt)}</span>
                            {isStaffMsg && !msg.isInternalNote && (
                              msg._optimistic ? (
                                <Clock size={11} />
                              ) : msg.isReadByCustomer ? (
                                <CheckCheck size={12} className="text-rose-500" title="Read by customer" />
                              ) : (
                                <Check size={12} title="Sent" />
                              )
                            )}
                          </div>
                        </div>
                        {isStaffMsg && (
                          <Avatar name={msg.senderName} src={msg.senderAvatar} role={msg.senderRole} size="sm" />
                        )}
                      </div>
                    );
                  })
                )}

                {customerTyping && (
                  <div className="text-[11px] text-rose-600 font-medium px-1">
                    {customerTyping} is typing...
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Reply Input */}
              <form
                onSubmit={handleSend}
                className={`p-3 border-t shrink-0 space-y-2 ${
                  isInternalNote ? 'bg-amber-50 border-amber-200' : 'bg-white border-gray-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setIsInternalNote((v) => !v)}
                    className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg transition ${
                      isInternalNote
                        ? 'bg-amber-200 text-amber-900'
                        : 'text-gray-500 hover:bg-gray-100'
                    }`}
                  >
                    <Lock size={12} />
                    {isInternalNote ? 'Internal Note (Hidden from Customer)' : 'Add Internal Note'}
                  </button>
                  <span className="text-[10px] text-gray-400">
                    Replying as <strong className="text-gray-700">{user?.name}</strong> ({isSuperAdmin ? 'Main Admin' : 'Support Moderator'})
                  </span>
                </div>

                {/* Pending Attachment Preview (not uploaded/sent until user clicks Send) */}
                {pendingAttachment && (
                  <div className="p-2 rounded-xl bg-rose-50/70 flex items-center gap-2.5">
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

                <div className="flex items-end gap-2">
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
                    disabled={sending || uploading}
                    className="p-2.5 rounded-xl border border-gray-200 text-gray-600 hover:text-rose-600 hover:border-rose-300 transition shrink-0 disabled:opacity-50"
                    title="Attach file"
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
                    placeholder={
                      isInternalNote
                        ? 'Write an internal note visible only to Admins & Moderators...'
                        : pendingAttachment
                          ? 'Add a caption (optional)...'
                          : 'Type your reply to the customer...'
                    }
                    className="flex-1 resize-none max-h-28 py-2.5 px-3 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-rose-400 focus:outline-none text-xs"
                  />
                  <button
                    type="submit"
                    disabled={sending || uploading || (!input.trim() && !pendingAttachment)}
                    className={`p-2.5 rounded-xl text-white shadow-sm transition shrink-0 disabled:opacity-50 ${
                      isInternalNote
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-gradient-to-br from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700'
                    }`}
                  >
                    {sending || uploading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {/* Support Team & Permissions Modal */}
      {staffModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} className="text-rose-600" />
                <h3 className="text-sm font-black text-gray-900">Support Team & Permissions</h3>
              </div>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-gray-100 text-gray-500"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 max-h-[65vh] overflow-y-auto divide-y divide-gray-100">
              {staffList.map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={s.name} src={s.avatar} role={s.supportRole} isOnline={s.isOnline} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">{s.name}</p>
                      <p className="text-[11px] text-gray-500 truncate">
                        {s.supportRoleLabel} · {s.activeConversationsCount} active
                      </p>
                    </div>
                  </div>

                  {isSuperAdmin && !s.isMainAdmin ? (
                    <button
                      type="button"
                      onClick={() => handleTogglePermission(s)}
                      className={`px-3 py-1 rounded-xl text-[11px] font-bold border transition shrink-0 ${
                        s.canAccessSupportChat
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'
                      }`}
                    >
                      {s.canAccessSupportChat ? 'Inbox Enabled' : 'Disabled'}
                    </button>
                  ) : (
                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full shrink-0">
                      {s.isMainAdmin ? 'Full Control' : s.canAccessSupportChat ? 'Active' : 'Disabled'}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
