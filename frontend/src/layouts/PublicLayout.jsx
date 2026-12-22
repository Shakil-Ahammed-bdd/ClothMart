// frontend/src/layouts/PublicLayout.jsx
// Main public layout wrapping storefront pages with Navbar and Footer.

import { Outlet, Link, useLocation } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, ShoppingBag, Building2 } from 'lucide-react';
import Navbar from '../components/common/Navbar.jsx';
import Footer from '../components/common/Footer.jsx';
import LiveChatWidget from '../components/common/LiveChatWidget.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function PublicLayout() {
  const { isAdmin } = useAuth();
  const location = useLocation();
  const skipPageTransition = /^\/(checkout|login|register|forgot-password)/i.test(location.pathname);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 overflow-x-clip pb-24 lg:pb-0">
      <Navbar />
      {isAdmin && (
        <div className="bg-purple-950 text-white border-b border-purple-800 px-4 py-2 text-xs">
          <div className="container-page flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-purple-200">
              <ShieldCheck size={15} className="text-purple-300 shrink-0" />
              <span>Admin Storefront Preview Mode — Your Admin privileges remain active.</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/shop/retail"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 font-semibold transition"
              >
                <ShoppingBag size={13} /> Retail Storefront
              </Link>
              <Link
                to="/shop/wholesale"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 font-semibold transition"
              >
                <Building2 size={13} /> Wholesale Portal
              </Link>
              <Link
                to="/admin/dashboard"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-purple-600 hover:bg-purple-500 text-white font-bold transition shadow-sm"
              >
                <ArrowLeft size={13} /> Back to Admin Dashboard
              </Link>
            </div>
          </div>
        </div>
      )}
      <main className="flex-1">
        <div
          key={skipPageTransition ? 'static-route' : location.pathname}
          className={!skipPageTransition ? 'cm-page-enter' : ''}
        >
          <Outlet />
        </div>
      </main>
      <Footer />
      <LiveChatWidget />
    </div>
  );
}
