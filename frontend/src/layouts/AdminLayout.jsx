// frontend/src/layouts/AdminLayout.jsx
// Shell layout for all admin dashboard modules with collapsible desktop sidebar, mobile drawer, and topbar.

import { useState, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import AdminSidebar from '../features/admin/components/AdminSidebar.jsx';
import AdminHeader from '../features/admin/components/AdminHeader.jsx';
import { BrandTextLoader } from '../components/common/Loader.jsx';

export default function AdminLayout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <AdminSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((v) => !v)}
      />

      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${collapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
        <AdminHeader onOpenSidebar={() => setSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          <Suspense fallback={<BrandTextLoader />}>
            <div key={location.pathname} className="cm-page-enter">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
