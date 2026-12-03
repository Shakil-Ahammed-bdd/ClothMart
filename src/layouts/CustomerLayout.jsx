// frontend/src/layouts/CustomerLayout.jsx
// Shared shell for all retail customer dashboard pages.
// Navbar + footer will be built in Phase 2.

import { Outlet } from 'react-router-dom';

export default function CustomerLayout() {
  // TODO Phase 2: add Navbar + Footer
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
