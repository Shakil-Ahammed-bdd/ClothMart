// frontend/src/components/common/WhatsAppSupportWidget.jsx
// Mobile-friendly floating WhatsApp & Call support widget for ClothMart storefront.

import { useState } from 'react';
import { MessageCircle, Phone, X } from 'lucide-react';

const WHATSAPP_URL = 'https://wa.me/8801516520790';
const PHONE_URL = 'tel:+8801516520790';
const DISPLAY_PHONE = '01516520790';

export default function WhatsAppSupportWidget() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-24 lg:bottom-4 right-4 z-30 flex flex-col items-end gap-2">
      {open && (
        <div className="bg-white border border-gray-200 rounded-2xl shadow-xl p-4 w-64 text-xs space-y-3 animate-fade-in">
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <span className="font-bold text-gray-900">ClothMart Support</span>
            <button type="button" onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600" aria-label="Close support">
              <X size={15} />
            </button>
          </div>
          <p className="text-gray-600">Need sizing help or quick order assistance? Reach us directly:</p>
          <a
            href={`${WHATSAPP_URL}?text=${encodeURIComponent('Hello ClothMart, I need assistance with a product.')}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition"
          >
            <MessageCircle size={15} /> Chat on WhatsApp
          </a>
          <a
            href={PHONE_URL}
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition"
          >
            <Phone size={15} /> Call {DISPLAY_PHONE}
          </a>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="WhatsApp Customer Support"
        className="w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105"
      >
        {open ? <X size={20} /> : <MessageCircle size={22} />}
      </button>
    </div>
  );
}
