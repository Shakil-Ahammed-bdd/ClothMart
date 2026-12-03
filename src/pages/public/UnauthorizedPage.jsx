// frontend/src/pages/public/UnauthorizedPage.jsx
// Access Denied page when a user attempts to access a route beyond their role.

import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/common/Button.jsx';

export default function UnauthorizedPage() {
  const { user } = useAuth();

  const getDashboardPath = () => {
    if (user?.role === 'ADMIN') return '/admin/dashboard';
    if (user?.role === 'WHOLESALE_CUSTOMER') return '/wholesale/dashboard';
    return '/dashboard';
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="card p-8 max-w-md w-full text-center shadow-lg">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 rounded-full mb-4">
          <ShieldAlert size={32} className="text-red-600" />
        </div>
        
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h1>
        <p className="text-gray-600 text-sm mb-4">
          You do not have permission to view this page. This area is restricted.
        </p>

        {user && (
          <div className="bg-gray-100 rounded-lg p-3 text-xs text-gray-700 mb-6 text-left">
            <p><span className="font-semibold">Logged in as:</span> {user.name} ({user.email})</p>
            <p><span className="font-semibold">Current Role:</span> <span className="badge badge-purple">{user.role}</span></p>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Link to={getDashboardPath()}>
            <Button variant="primary" fullWidth className="gap-2">
              <Home size={16} /> Return to Your Dashboard
            </Button>
          </Link>
          <Link to="/">
            <Button variant="ghost" fullWidth className="gap-2">
              <ArrowLeft size={16} /> Go to Storefront
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
