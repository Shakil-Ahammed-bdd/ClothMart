// frontend/src/components/common/ProtectedRoute.jsx
// Route protection component for Role-Based Access Control (RBAC).
// Checks:
//   1. Authentication status (redirects to /login if unauthenticated)
//   2. User role (redirects back to user's own homeRoute if role is not allowed)

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageLoader } from './Loader.jsx';

/**
 * @param {Object} props
 * @param {React.ReactNode} props.children
 * @param {Array<string>} [props.allowedRoles] - e.g. ['ADMIN'] or ['WHOLESALE_CUSTOMER']
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const {
    isAuthenticated,
    user,
    loading,
    homeRoute,
    isPendingWholesale,
    isRejectedWholesale,
    isWholesale,
  } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader message="Verifying session..." />;
  }

  if (!isAuthenticated) {
    // Preserve the intended destination in route state
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const isWholesaleRoute =
      allowedRoles.includes('WHOLESALE_CUSTOMER') && !allowedRoles.includes('CUSTOMER');

    if (isWholesaleRoute && (isPendingWholesale || isRejectedWholesale)) {
      return <Navigate to="/wholesale/application-status" replace />;
    }

    const hasRole =
      user &&
      allowedRoles.includes(user.role) &&
      (!isWholesaleRoute || user.role === 'ADMIN' || isWholesale);

    if (!hasRole) {
      return <Navigate to={homeRoute || '/'} replace />;
    }
  }

  return children;
}

/**
 * Allows Guest visitors, pure Retail Customers, and Admin (in storefront preview mode).
 * Redirects Approved Wholesale -> /shop/wholesale,
 * and Pending/Rejected Wholesale -> /wholesale/application-status.
 */
export function GuestOrRetailRoute({ children }) {
  const {
    isAuthenticated,
    loading,
    isWholesale,
    isPendingWholesale,
    isRejectedWholesale,
  } = useAuth();

  if (loading) {
    return <PageLoader message="Loading storefront..." />;
  }

  if (isAuthenticated) {
    if (isWholesale) return <Navigate to="/shop/wholesale" replace />;
    if (isPendingWholesale || isRejectedWholesale) {
      return <Navigate to="/wholesale/application-status" replace />;
    }
  }

  return children;
}

/**
 * Allows only Pending/Rejected Wholesale applicants (or Admin).
 * Approved Wholesale users are redirected to /shop/wholesale.
 * Pure Retail Customers are redirected back to their own storefront.
 */
export function WholesaleApplicantRoute({ children }) {
  const {
    isAuthenticated,
    loading,
    homeRoute,
    isAdmin,
    isWholesale,
    isPendingWholesale,
    isRejectedWholesale,
  } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader message="Verifying wholesale status..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isWholesale) {
    return <Navigate to="/shop/wholesale" replace />;
  }

  if (isAdmin || isPendingWholesale || isRejectedWholesale) {
    return children;
  }

  return <Navigate to={homeRoute || '/'} replace />;
}

/**
 * Strictly allows SUPER ADMIN only (role === 'ADMIN' && isSuperAdmin === true).
 * Regular Admins, Staff, Wholesale, and Customers are redirected back to their home route.
 */
export function SuperAdminRoute({ children }) {
  const { isAuthenticated, isSuperAdmin, homeRoute, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader message="Verifying Super Admin access..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isSuperAdmin) {
    return <Navigate to={homeRoute || '/'} replace />;
  }

  return children;
}

/**
 * Redirects already-authenticated users away from /login and /register to their home route.
 */
export function PublicAuthRoute({ children }) {
  const { isAuthenticated, loading, homeRoute } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader message="Checking session..." />;
  }

  if (isAuthenticated && !location.state?.fromRegistration) {
    const fromObj = location.state?.from;
    const queryRedirect = new URLSearchParams(location.search).get('redirect');
    const redirectTarget = fromObj
      ? `${fromObj.pathname}${fromObj.search || ''}`
      : queryRedirect || null;
    return <Navigate to={redirectTarget || homeRoute} replace />;
  }

  return children;
}
