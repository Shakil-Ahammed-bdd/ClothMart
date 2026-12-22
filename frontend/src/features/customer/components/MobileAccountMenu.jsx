// frontend/src/features/customer/components/MobileAccountMenu.jsx
// Slide-over mobile Account Menu drawer matching Reference Image 2 — strictly < lg screens.
// Distinct from the global storefront MobileMenuDrawer.

import { useEffect } from 'react';
import { X, ArrowRight, ChevronRight, LogOut } from 'lucide-react';

export default function MobileAccountMenu({
  isOpen,
  onClose,
  user,
  isWholesale = false,
  tabs = [],
  activeTab,
  onSelectTab,
  onLogout,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <div
      className={`lg:hidden fixed inset-0 z-[60] transition-opacity duration-300 ${
        isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!isOpen}
    >
      {/* Semi-transparent Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Slide-over Account Menu Panel (Reference Image 2) */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Account navigation menu"
        className={`relative z-10 h-[100dvh] max-h-[100dvh] w-full max-w-[380px] bg-white shadow-2xl flex flex-col overflow-hidden transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Dark Charcoal User Header with Circular Outlined Close Button */}
        <div className="bg-[#262626] text-white px-5 py-5 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-white truncate">{user?.name || 'Guest'}</h2>
            <p className="text-xs text-gray-300 truncate mt-0.5">{user?.email || ''}</p>
            <p className="text-[11px] text-gray-400 mt-1">
              {isWholesale
                ? 'Wholesale Partner'
                : user?.role === 'ADMIN'
                ? 'Administrator'
                : 'Retail Customer'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account menu"
            className="w-8 h-8 rounded-full border border-white/60 text-white flex items-center justify-center shrink-0 hover:bg-white/15 transition"
          >
            <X size={16} />
          </button>
        </div>

        {/* Account Navigation Items — smoothly scrollable to the very last item */}
        <nav
          className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-4 py-4 space-y-1.5 pb-[max(6rem,calc(env(safe-area-inset-bottom)+5.5rem))]"
          style={{ WebkitOverflowScrolling: 'touch' }}
          aria-label="Mobile account navigation"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const isOrders = tab.id === 'orders';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onSelectTab(tab.id);
                  onClose();
                }}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm transition ${
                  active
                    ? 'bg-[#262626] text-white font-semibold shadow-sm'
                    : isOrders
                    ? 'bg-gray-100 text-gray-800 font-medium hover:bg-gray-200/70'
                    : 'text-gray-600 font-medium hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{tab.label}</span>
                </span>
                {active ? (
                  <ArrowRight size={16} />
                ) : isOrders ? (
                  <ChevronRight size={16} className="text-gray-500" />
                ) : null}
              </button>
            );
          })}

          <div className="pt-4 mt-3 border-t border-gray-100 pb-6">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="w-full flex items-center justify-center gap-2 bg-[#262626] hover:bg-black text-white rounded-xl py-3 text-sm font-semibold transition"
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        </nav>
      </aside>
    </div>
  );
}
