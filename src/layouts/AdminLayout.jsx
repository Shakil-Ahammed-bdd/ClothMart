// frontend/src/layouts/AdminLayout.jsx
// Shell layout for all admin dashboard modules with collapsible sidebar and topbar.

import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import AdminSidebar from '../features/admin/components/AdminSidebar.jsx';
import AdminHeader from '../features/admin/components/AdminHeader.jsx';

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Responsive Admin Sidebar */}
      <AdminSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main Container (Shifted right on desktop for 64 / 16rem width) */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Admin Header */}
        <AdminHeader onOpenSidebar={() => setSidebarOpen(true)} />

        {/* Dynamic Page Content */}
        <main className="flex-1 p-4 sm:p-8 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
