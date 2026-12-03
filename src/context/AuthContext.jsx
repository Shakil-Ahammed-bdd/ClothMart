// frontend/src/context/AuthContext.jsx
// Provides authentication state to the entire application.
// Exposes: user, token, login(), logout(), isAuthenticated, role helpers.
// Full implementation added in Phase 2 (Authentication phase).

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as authApi from '../services/authApi.js';

const AuthContext = createContext(null);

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

  // Rehydrate from localStorage on first load and sync latest DB role
  useEffect(() => {
    let active = true;
    async function initSession() {
      try {
        const savedToken = localStorage.getItem('clothmart_token');
        const savedUser  = localStorage.getItem('clothmart_user');
        if (savedToken && savedUser) {
          if (active) {
            setToken(savedToken);
            setUser(JSON.parse(savedUser));
          }
          await refreshUser();
        }
      } catch {
        // Corrupted storage – ignore
      } finally {
        if (active) setLoading(false);
      }
    }
    initSession();
    return () => { active = false; };
  }, [refreshUser]);

  /** Persist session after a successful login */
  const login = (userData, jwtToken) => {
    setUser(userData);
    setToken(jwtToken);
    localStorage.setItem('clothmart_token', jwtToken);
    localStorage.setItem('clothmart_user',  JSON.stringify(userData));
  };

  /** Clear session */
  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('clothmart_token');
    localStorage.removeItem('clothmart_user');
  };

  // Role helpers
  const isAdmin     = user?.role === 'ADMIN';
  const isWholesale = user?.role === 'WHOLESALE_CUSTOMER';
  const isCustomer  = user?.role === 'CUSTOMER';

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: !!token,
        isAdmin,
        isWholesale,
        isCustomer,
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
