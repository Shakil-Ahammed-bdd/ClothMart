// frontend/src/components/common/Modal.jsx
// Generic accessible modal dialog.
// Usage:
//   <Modal isOpen={open} onClose={() => setOpen(false)} title="Confirm">
//     <p>Your content here</p>
//   </Modal>

import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ isOpen, onClose, title, children, size = 'md' }) {
  // Close on Escape key & lock background page scroll while modal is open
  useEffect(() => {
    if (!isOpen) return undefined;
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      {/* Scrollable centering wrapper: centers short modals, allows full natural scroll for tall modals */}
      <div className="flex min-h-full items-start sm:items-center justify-center p-3 sm:p-6">
        {/* Panel */}
        <div
          className={`relative bg-white rounded-2xl shadow-2xl w-full ${widths[size] ?? widths.md} my-auto min-w-0 animate-slide-up`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-gray-100">
            <h2 id="modal-title" className="text-base sm:text-lg font-semibold text-gray-900 min-w-0 break-words">
              {title}
            </h2>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition shrink-0"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
          {/* Body */}
          <div className="px-4 sm:px-6 py-4 sm:py-5">{children}</div>
        </div>
      </div>
    </div>
  );
}
