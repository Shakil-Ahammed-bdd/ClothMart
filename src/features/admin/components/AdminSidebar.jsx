// frontend/src/features/admin/components/AdminSidebar.jsx
// Responsive administrative navigation sidebar.

import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Layers,
  Boxes,
  Users,
  Building2,
  FileCheck,
  ShoppingBag,
  ShieldCheck,
  BarChart3,
  Bell,
  Settings,
  LogOut,
  X,
  Store,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';

export default function AdminSidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();

  const navigationSections = [
    {
      title: 'Core',
      items: [
        { to: '/admin/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
      ],
    },
    {
      title: 'Catalogue & Stock',
      items: [
        { to: '/admin/products', label: 'Products', icon: <Package size={18} /> },
        { to: '/admin/categories', label: 'Categories', icon: <Layers size={18} /> },
        { to: '/admin/inventory', label: 'Inventory', icon: <Boxes size={18} /> },
      ],
    },
    {
      title: 'Commercial & Sales',
      items: [
        { to: '/admin/customers', label: 'Retail Customers', icon: <Users size={18} /> },
        { to: '/admin/wholesale-customers', label: 'Wholesale Merchants', icon: <Building2 size={18} /> },
        { to: '/admin/wholesale-applications', label: 'Wholesale Applications', icon: <FileCheck size={18} /> },
        { to: '/admin/orders', label: 'Orders & Fulfillment', icon: <ShoppingBag size={18} /> },
      ],
    },
    {
      title: 'Control & Reports',
      items: [
        { to: '/admin/admins', label: 'Admin Team', icon: <ShieldCheck size={18} /> },
        { to: '/admin/analytics', label: 'Analytics & Reports', icon: <BarChart3 size={18} /> },
        { to: '/admin/notifications', label: 'Notifications', icon: <Bell size={18} /> },
        { to: '/admin/settings', label: 'Store Settings', icon: <Settings size={18} /> },
      ],
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Shell */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-gray-900 text-gray-200 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-800 bg-gray-950/40">
          <NavLink to="/admin/dashboard" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-black shadow-md">
              CM
            </div>
            <div>
              <span className="font-black text-white tracking-tight text-lg">
                Cloth<span className="text-purple-400">Mart</span>
              </span>
              <span className="text-[10px] text-gray-400 uppercase font-bold block -mt-1 tracking-wider">
                Admin Suite
              </span>
            </div>
          </NavLink>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Links Scrollable Area */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          {navigationSections.map((section) => (
            <div key={section.title}>
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 px-3 block mb-2">
                {section.title}
              </span>
              <nav className="space-y-1">
                {section.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => {
                      if (window.innerWidth < 1024) onClose();
                    }}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                        isActive
                          ? 'bg-purple-600 text-white shadow-sm'
                          : 'text-gray-300 hover:bg-gray-800/80 hover:text-white'
                      }`
                    }
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
          ))}
        </div>

        {/* Bottom Storefront & Sign Out */}
        <div className="p-4 border-t border-gray-800 bg-gray-950/30 space-y-1">
          <NavLink
            to="/shop/retail"
            target="_blank"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-gray-800 transition"
          >
            <Store size={16} />
            <span>Visit Retail Storefront</span>
          </NavLink>
          <NavLink
            to="/shop/wholesale"
            target="_blank"
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-gray-800 transition"
          >
            <Building2 size={16} />
            <span>Visit Wholesale Portal</span>
          </NavLink>

          <div className="pt-2 border-t border-gray-800/60 flex items-center justify-between px-2">
            <div className="truncate">
              <div className="text-xs font-bold text-white truncate">{user?.name}</div>
              <div className="text-[10px] text-gray-400 truncate">{user?.email}</div>
            </div>
            <button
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
