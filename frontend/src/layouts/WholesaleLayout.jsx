// frontend/src/layouts/WholesaleLayout.jsx
// Shared shell for all wholesale customer dashboard pages.
// Sidebar + header will be built in Phase 5 (Wholesale phase).

import { Outlet } from 'react-router-dom';

export default function WholesaleLayout() {
  // TODO Phase 5: add WholesaleSidebar + WholesaleHeader
  return (
    <div className="flex min-h-screen bg-gray-50">
      <main className="flex-1 p-6">
        <Outlet />
      </main>
    </div>
  );
}
