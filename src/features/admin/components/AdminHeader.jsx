// frontend/src/features/admin/components/AdminHeader.jsx
// Administrative topbar with hamburger toggle, breadcrumb, live notifications, and user status.

import { useLocation, Link } from 'react-router-dom';
import { Menu, ExternalLink } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import NotificationDropdown from '../../../components/common/NotificationDropdown.jsx';

export default function AdminHeader({ onOpenSidebar }) {
  const { user } = useAuth();
  const location = useLocation();

  // Compute breadcrumb title based on path
  const pathTitles = {
    '/admin/dashboard': 'Overview Dashboard',
    '/admin/products': 'Products Catalogue',
    '/admin/categories': 'Category Management',
    '/admin/inventory': 'Variant Inventory Levels',
    '/admin/customers': 'Retail Customers',
    '/admin/wholesale-customers': 'Wholesale Merchants',
    '/admin/wholesale-applications': 'Wholesale Applications Review',
    '/admin/orders': 'Orders & Fulfillment',
    '/admin/admins': 'Administrative Team',
    '/admin/analytics': 'Analytics & Reports',
    '/admin/notifications': 'System Notifications',
    '/admin/settings': 'Store Configuration',
  };

  const currentTitle = pathTitles[location.pathname] || 'Administration';

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-200 shadow-sm flex items-center justify-between px-4 sm:px-8">
      {/* Left: Mobile Toggle & Page Title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenSidebar}
          className="p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu size={22} />
        </button>

        <div>
          <h1 className="text-base sm:text-lg font-black text-gray-900 tracking-tight">
            {currentTitle}
          </h1>
          <span className="hidden sm:block text-[11px] text-gray-400 -mt-0.5">
            ClothMart Administrator Portal
          </span>
        </div>
      </div>

      {/* Right: Quick actions & Profile */}
      <div className="flex items-center gap-3 sm:gap-4">
        <Link
          to="/shop/retail"
          target="_blank"
          className="hidden md:flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-purple-700 bg-gray-50 hover:bg-purple-50 px-3 py-1.5 rounded-xl border border-gray-100 transition"
        >
          <span>Storefront</span>
          <ExternalLink size={12} />
        </Link>

        {/* In-app Notifications Dropdown */}
        <NotificationDropdown />

        {/* User Badge */}
        <div className="flex items-center gap-2 pl-3 border-l border-gray-100">
          <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 font-bold flex items-center justify-center text-xs shadow-inner">
            {user?.name?.charAt(0) || 'A'}
          </div>
          <div className="hidden sm:block text-left">
            <span className="text-xs font-bold text-gray-900 block leading-tight">
              {user?.name}
            </span>
            <span className="text-[10px] font-semibold text-purple-600 uppercase tracking-wider block">
              {user?.role}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
