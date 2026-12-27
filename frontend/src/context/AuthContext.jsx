// frontend/src/context/AuthContext.jsx
// Provides authentication state to the entire application.
// Exposes: user, token, login(), logout(), isAuthenticated, role helpers.
// Full implementation added in Phase 2 (Authentication phase).

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as authApi from '../services/authApi.js';

const AuthContext = createContext(null);

export function getHomeRouteForUser(user) {
  if (!user) return '/';
  if (user.role === 'ADMIN') return '/admin/dashboard';
  const wsStatus =
    user.wholesaleStatus ||
    user.wholesaleApplication?.status ||
    (user.role === 'WHOLESALE_CUSTOMER' ? 'APPROVED' : 'NOT_APPLIED');
  if (user.role === 'WHOLESALE_CUSTOMER' && wsStatus !== 'PENDING' && wsStatus !== 'REJECTED') {
    return '/shop/wholesale';
  }
  if (wsStatus === 'PENDING' || wsStatus === 'REJECTED') {
    return '/wholesale/application-status';
  }
  return '/shop/retail';
}

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [token,   setToken]   = useState(null);
  const [loading, setLoading] = useState(true);  // checking persisted session

  /** Fetch latest user profile/role from backend DB (e.g. after Admin wholesale approval) */
  const refreshUser = useCallback(async () => {
    try {
      const savedToken = localStorage.getItem('clothmart_token');
      if (!savedToken) return null;
      const res = await authApi.getProfile();
      const freshUser = res.data?.data;
      if (freshUser) {
        setUser(freshUser);
        localStorage.setItem('clothmart_user', JSON.stringify(freshUser));
        return freshUser;
      }
    } catch {
      // Ignore transient network errors; 401 is handled by api.js interceptor
    }
    return null;
  }, []);

  // Rehydrate from localStorage synchronously/immediately and sync latest DB role in background
  useEffect(() => {
    let active = true;
    try {
      const savedToken = localStorage.getItem('clothmart_token');
      const savedUser  = localStorage.getItem('clothmart_user');
      if (savedToken && savedUser) {
        if (active) {
          setToken(savedToken);
          setUser(JSON.parse(savedUser));
          setLoading(false);
        }
        // Non-blocking background sync so cached users never wait on network for first paint
        refreshUser();
        return () => { active = false; };
      }
    } catch {
      // Corrupted storage – ignore
    }
    if (active) setLoading(false);
    return () => { active = false; };
  }, [refreshUser]);

  useEffect(() => {
    const handleForceRefresh = () => {
      refreshUser();
    };
    window.addEventListener('clothmart:auth-refresh', handleForceRefresh);
    return () => window.removeEventListener('clothmart:auth-refresh', handleForceRefresh);
  }, [refreshUser]);

  /** Persist session after a successful login */
  const login = (userData, jwtToken) => {
    setUser(userData);
    setToken(jwtToken);
    localStorage.setItem('clothmart_token', jwtToken);
    localStorage.setItem('clothmart_user',  JSON.stringify(userData));
    window.dispatchEvent(new CustomEvent('clothmart:user-logged-in'));
  };

  /** Clear session and trigger cart isolation cleanup */
  const logout = () => {
    const prevUserId = user?.id;
    setUser(null);
    setToken(null);
    localStorage.removeItem('clothmart_token');
    localStorage.removeItem('clothmart_user');
    sessionStorage.removeItem('clothmart_buy_now');
    window.dispatchEvent(
      new CustomEvent('clothmart:user-logged-out', { detail: { prevUserId } })
    );
  };

  // Role helpers
  const wholesaleStatus =
    user?.wholesaleStatus ||
    user?.wholesaleApplication?.status ||
    (user?.role === 'WHOLESALE_CUSTOMER' ? 'APPROVED' : 'NOT_APPLIED');
  const isAdmin = user?.role === 'ADMIN';
  const isSuperAdmin = isAdmin && Boolean(user?.isSuperAdmin);
  const isPendingWholesale = user?.role === 'CUSTOMER' && wholesaleStatus === 'PENDING';
  const isRejectedWholesale = user?.role === 'CUSTOMER' && wholesaleStatus === 'REJECTED';
  const isWholesale =
    user?.role === 'WHOLESALE_CUSTOMER' &&
    wholesaleStatus !== 'PENDING' &&
    wholesaleStatus !== 'REJECTED';
  const isCustomer = user?.role === 'CUSTOMER' && !isPendingWholesale && !isRejectedWholesale;
  const homeRoute = getHomeRouteForUser(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!token,
        isAdmin,
        isSuperAdmin,
        isWholesale,
        isCustomer,
        isPendingWholesale,
        isRejectedWholesale,
        wholesaleStatus,
        homeRoute,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Custom hook – use inside any component that needs auth */
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export default AuthContext;
