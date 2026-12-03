// frontend/src/components/common/ProtectedRoute.jsx
// Route protection component for Role-Based Access Control (RBAC).
// Checks:
//   1. Authentication status (redirects to /login if unauthenticated)
//   2. User role (redirects to /unauthorized if role is not allowed)

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageLoader } from './Loader.jsx';

/**
 * @param {Object} props
 * @param {React.ReactNode} props.children
 * @param {Array<string>} [props.allowedRoles] - e.g. ['ADMIN'] or ['WHOLESALE_CUSTOMER']
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader message="Verifying session..." />;
  }

  if (!isAuthenticated) {
    // Preserve the intended destination in route state
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const hasRole = user && allowedRoles.includes(user.role);
    if (!hasRole) {
      // User is logged in but lacks required permission
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return children;
}
