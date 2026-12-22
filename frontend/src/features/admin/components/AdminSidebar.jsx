// frontend/src/features/admin/components/AdminSidebar.jsx
// Collapsible & responsive administrative navigation sidebar organized by ClothMart business modules.

import { NavLink } from 'react-router-dom';
import {
  Building2,
  CreditCard,
  FileCheck,
  Globe,
  History,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  MessageSquareHeart,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Truck,
  Users,
  Wallet,
  X,
  BarChart3,
  Bell,
  Boxes,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import ClothMartLogo from '../../../components/common/ClothMartLogo.jsx';

export default function AdminSidebar({ isOpen, onClose, collapsed, onToggleCollapse }) {
  const { user, isSuperAdmin, logout } = useAuth();

  const navigationSections = [
    {
      title: 'Overview',
      items: [
        { to: '/admin/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
        { to: '/admin/analytics', label: 'Analytics & Reports', icon: <BarChart3 size={17} /> },
      ],
    },
    {
      title: 'Store Management',
      items: [
        { to: '/admin/products', label: 'Products & Variants', icon: <Package size={17} /> },
        { to: '/admin/categories', label: 'Categories', icon: <Layers size={17} /> },
        { to: '/admin/inventory', label: 'Inventory Control', icon: <Boxes size={17} /> },
        { to: '/admin/support-chat', label: 'Support Chat', icon: <MessageSquareHeart size={17} /> },
        { to: '/admin/engagement', label: 'Reviews, Returns & Support', icon: <MessageSquare size={17} /> },
      ],
    },
    {
      title: 'Sales & Delivery',
      items: [
        { to: '/admin/orders', label: 'Orders & Fulfillment', icon: <ShoppingBag size={17} /> },
        { to: '/admin/delivery', label: 'Delivery & Shipments', icon: <Truck size={17} /> },
        ...(isSuperAdmin
          ? [
              { to: '/admin/business-finance', label: 'Business Finance & Investment', icon: <Wallet size={17} /> },
              { to: '/admin/finance', label: 'Finance & Transactions', icon: <CreditCard size={17} /> },
            ]
          : []),
      ],
    },
    {
      title: 'Customer Management',
      items: [
        { to: '/admin/customers', label: 'Retail Customers', icon: <Users size={17} /> },
        { to: '/admin/wholesale-customers', label: 'Wholesale Merchants', icon: <Building2 size={17} /> },
        { to: '/admin/wholesale-applications', label: 'Wholesale Applications', icon: <FileCheck size={17} /> },
      ],
    },
    {
      title: 'Marketing & Website',
      items: [
        { to: '/admin/banners', label: 'Banner Management', icon: <ImageIcon size={17} /> },
        { to: '/admin/coupons', label: 'Coupons & Campaigns', icon: <Tag size={17} /> },
        { to: '/admin/website-content', label: 'Website Content', icon: <Globe size={17} /> },
      ],
    },
    {
      title: 'System',
      items: [
        { to: '/admin/admins', label: 'Admin Team & Roles', icon: <ShieldCheck size={17} /> },
        { to: '/admin/notifications', label: 'Notifications', icon: <Bell size={17} /> },
        { to: '/admin/audit-logs', label: 'Audit Logs', icon: <History size={17} /> },
        { to: '/admin/settings', label: 'Settings', icon: <Settings size={17} /> },
      ],
    },
  ];

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 bg-gray-900 text-gray-200 flex flex-col transition-all duration-200 lg:translate-x-0 ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        } w-64 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-gray-800 bg-gray-950/40 shrink-0">
          <NavLink to="/admin/dashboard" className="flex items-center overflow-hidden">
            <ClothMartLogo
              variant={collapsed ? 'mark' : 'horizontal'}
              size="sm"
              tone="dark"
              subtitle={collapsed ? '' : 'Admin Suite'}
            />
          </NavLink>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {navigationSections.map((section) => (
            <div key={section.title}>
              {!collapsed && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-3 block mb-1.5">
                  {section.title}
                </span>
              )}
              <nav className="space-y-1">
                {section.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    onClick={() => {
                      if (window.innerWidth < 1024) onClose();
                    }}
                    className={({ isActive }) =>
                      `flex items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3'} py-2 rounded-xl text-xs font-semibold transition ${
                        isActive
                          ? 'bg-primary-600 text-white shadow-sm'
                          : 'text-gray-300 hover:bg-gray-800/80 hover:text-white'
                      }`
                    }
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                ))}
              </nav>
            </div>
          ))}
        </div>

        {/* Storefront Links & User */}
        <div className="p-3 border-t border-gray-800 bg-gray-950/30 space-y-1 shrink-0">
          <NavLink
            to="/shop/retail"
            title="Visit Retail Storefront"
            className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5 px-3'} py-1.5 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-gray-800 transition`}
          >
            <Store size={15} />
            {!collapsed && <span>Visit Retail Storefront</span>}
          </NavLink>
          <NavLink
            to="/shop/wholesale"
            title="Visit Wholesale Portal"
            className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5 px-3'} py-1.5 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-gray-800 transition`}
          >
            <Building2 size={15} />
            {!collapsed && <span>Visit Wholesale Portal</span>}
          </NavLink>

          <div className={`pt-2 border-t border-gray-800/60 flex items-center ${collapsed ? 'justify-center' : 'justify-between px-2'}`}>
            {!collapsed && (
              <div className="truncate">
                <div className="text-xs font-bold text-white truncate">{user?.name}</div>
                <div className="text-[10px] text-gray-400 truncate">{user?.email}</div>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-gray-800 transition"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
