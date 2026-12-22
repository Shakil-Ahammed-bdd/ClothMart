// frontend/src/features/admin/components/AdminHeader.jsx
// Administrative topbar with breadcrumbs, live Global Search, Notification Center, and Profile Dropdown.

import { useState, useEffect, useRef } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  ExternalLink,
  ChevronRight,
  User,
  Settings,
  LogOut,
  ShieldCheck,
  Package,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import NotificationDropdown from '../../../components/common/NotificationDropdown.jsx';
import api from '../../../services/api.js';

const PATH_TITLES = {
  '/admin/dashboard': 'Dashboard Overview',
  '/admin/products': 'Products Management',
  '/admin/categories': 'Category Management',
  '/admin/inventory': 'Inventory & Stock Control',
  '/admin/customers': 'Retail Customers',
  '/admin/wholesale-customers': 'Wholesale Merchants',
  '/admin/wholesale-applications': 'Wholesale Applications',
  '/admin/orders': 'Orders & Fulfillment',
  '/admin/delivery': 'Delivery & Shipments',
  '/admin/finance': 'Finance & Transactions',
  '/admin/coupons': 'Discounts & Coupons',
  '/admin/website-content': 'Website & Storefront Content',
  '/admin/engagement': 'Reviews, Returns & Support',
  '/admin/support-chat': 'Live Support Chat Inbox',
  '/admin/admins': 'Admin Team & Roles',
  '/admin/analytics': 'Analytics & CSV Reports',
  '/admin/notifications': 'Notification Center',
  '/admin/audit-logs': 'Admin Audit Logs',
  '/admin/settings': 'Store Configuration',
};

export default function AdminHeader({ onOpenSidebar }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef(null);
  const profileRef = useRef(null);

  const currentTitle = PATH_TITLES[location.pathname] || 'Administration';

  useEffect(() => {
    const handleOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchResults(null);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults(null);
      return;
    }
    const t = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await api.get('/admin/search', { params: { q } });
        setSearchResults(res.data?.data || null);
      } catch {
        setSearchResults(null);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const jumpTo = (path) => {
    setSearchResults(null);
    setSearchQuery('');
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 sm:px-6 gap-4">
      {/* Left: Mobile Toggle, Breadcrumbs & Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>

        <div className="min-w-0">
          <div className="hidden sm:flex items-center gap-1 text-[11px] text-gray-400">
            <Link to="/admin/dashboard" className="hover:text-gray-700 font-medium">Admin</Link>
            <ChevronRight size={12} />
            <span className="text-gray-600 font-semibold truncate">{currentTitle}</span>
          </div>
          <h1 className="text-sm sm:text-base font-black text-gray-900 tracking-tight truncate">
            {currentTitle}
          </h1>
        </div>
      </div>

      {/* Center: Global Admin Search */}
      <div className="relative flex-1 max-w-md hidden md:block" ref={searchRef}>
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search orders (#id), products, or customers..."
            className="w-full pl-9 pr-8 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:border-primary-500 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setSearchResults(null); }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {searchResults && (
          <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-gray-200 rounded-2xl shadow-xl p-2 z-50 max-h-80 overflow-y-auto text-xs">
            {searching ? (
              <p className="p-3 text-gray-500">Searching...</p>
            ) : (
              <>
                {searchResults.orders?.length > 0 && (
                  <div className="mb-2">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase text-gray-400">Orders</div>
                    {searchResults.orders.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => jumpTo('/admin/orders')}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-gray-50 text-left"
                      >
                        <span className="flex items-center gap-2 font-semibold text-gray-800">
                          <ShoppingBag size={13} className="text-primary-600" /> Order #{o.id} · {o.user?.name}
                        </span>
                        <span className="text-[10px] font-bold text-gray-500">{o.status}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.products?.length > 0 && (
                  <div className="mb-2">
                    <div className="px-2 py-1 text-[10px] font-bold uppercase text-gray-400">Products</div>
                    {searchResults.products.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => jumpTo('/admin/products')}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-gray-50 text-left"
                      >
                        <span className="flex items-center gap-2 font-semibold text-gray-800 truncate">
                          <Package size={13} className="text-purple-600" /> {p.name}
                        </span>
                        <span className="text-[10px] font-bold text-gray-500">৳{p.retailPrice}</span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.customers?.length > 0 && (
                  <div>
                    <div className="px-2 py-1 text-[10px] font-bold uppercase text-gray-400">Customers</div>
                    {searchResults.customers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => jumpTo(c.role === 'WHOLESALE_CUSTOMER' ? '/admin/wholesale-customers' : '/admin/customers')}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-gray-50 text-left"
                      >
                        <span className="flex items-center gap-2 font-semibold text-gray-800 truncate">
                          <Users size={13} className="text-emerald-600" /> {c.name} ({c.email})
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {!searchResults.orders?.length && !searchResults.products?.length && !searchResults.customers?.length && (
                  <p className="p-3 text-gray-500 text-center">No matching records found.</p>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Right: Storefront Preview, Notifications & Profile Dropdown */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <Link
          to="/shop/retail"
          className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-primary-600 bg-gray-50 hover:bg-primary-50 px-3 py-1.5 rounded-xl border border-gray-200 transition"
        >
          <span>Storefront</span>
          <ExternalLink size={12} />
        </Link>

        <NotificationDropdown />

        <div className="relative pl-2 border-l border-gray-200" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            className="flex items-center gap-2 p-1 rounded-xl hover:bg-gray-50 transition"
            aria-label="Admin profile menu"
          >
            <div className="w-8 h-8 rounded-xl bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-xs">
              {user?.name?.charAt(0) || 'A'}
            </div>
            <div className="hidden sm:block text-left">
              <span className="text-xs font-bold text-gray-900 block leading-tight">{user?.name}</span>
              <span className="text-[10px] font-semibold text-primary-600 uppercase tracking-wider block">
                {user?.role}
              </span>
            </div>
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-gray-200 rounded-2xl shadow-xl py-2 z-50 text-xs">
              <div className="px-4 py-2 border-b border-gray-100">
                <p className="font-bold text-gray-900 truncate">{user?.name}</p>
                <p className="text-[11px] text-gray-500 truncate">{user?.email}</p>
              </div>
              <Link to="/shop/retail" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-50">
                <ShoppingBag size={14} /> Visit Retail Storefront
              </Link>
              <Link to="/shop/wholesale" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-50">
                <User size={14} /> Visit Wholesale Portal
              </Link>
              <Link to="/admin/admins" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-50">
                <ShieldCheck size={14} /> Admin Team
              </Link>
              <Link to="/admin/settings" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-50">
                <Settings size={14} /> Store Settings
              </Link>
              <div className="my-1 border-t border-gray-100" />
              <button
                type="button"
                onClick={() => { setProfileOpen(false); logout(); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50 font-semibold text-left"
              >
                <LogOut size={14} /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
