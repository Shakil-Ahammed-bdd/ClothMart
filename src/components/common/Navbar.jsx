// frontend/src/components/common/Navbar.jsx
// Main navigation bar for public, retail, and wholesale storefronts.

import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag, ShoppingCart, User, Menu, X, Building2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import Button from './Button.jsx';
import NotificationDropdown from './NotificationDropdown.jsx';

export default function Navbar() {
  const {
    user,
    isAuthenticated,
    logout,
    isAdmin,
    isWholesale,
    isPendingWholesale,
    isRejectedWholesale,
    homeRoute,
  } = useAuth();
  const { totalItems, retailTotalItems, wholesaleTotalItems } = useCart();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (path) => location.pathname === path;
  const isApplicant = isPendingWholesale || isRejectedWholesale;
  const visibleCartCount = isWholesale
    ? wholesaleTotalItems
    : isApplicant || isAdmin
    ? 0
    : retailTotalItems || totalItems;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm">
      <div className="container-page flex items-center justify-between h-16">
        {/* Brand Logo */}
        <Link to={homeRoute} className="flex items-center gap-2">
          <div className="w-9 h-9 bg-primary-600 rounded-xl flex items-center justify-center text-white shadow-sm">
            <ShoppingBag size={20} />
          </div>
          <span className="text-xl font-black text-gray-900 tracking-tight">
            Cloth<span className="text-primary-600">Mart</span>
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-6">
          {(!isWholesale && !isApplicant) && (
            <Link
              to="/shop/retail"
              className={`text-sm font-semibold transition ${
                isActive('/') || isActive('/shop/retail')
                  ? 'text-primary-600 border-b-2 border-primary-600 py-5'
                  : 'text-gray-600 hover:text-primary-600 py-5'
              }`}
            >
              Retail Clothing
            </Link>
          )}
          {(isWholesale || isAdmin) && (
            <>
              <Link
                to="/shop/wholesale"
                className={`text-sm font-semibold flex items-center gap-1.5 transition ${
                  isActive('/shop/wholesale')
                    ? 'text-primary-600 border-b-2 border-primary-600 py-5'
                    : 'text-gray-600 hover:text-primary-600 py-5'
                }`}
              >
                <Building2 size={16} /> Wholesale Products
              </Link>
              {isWholesale && (
                <Link
                  to="/wholesale/dashboard"
                  className={`text-sm font-semibold transition ${
                    isActive('/wholesale/dashboard')
                      ? 'text-primary-600 border-b-2 border-primary-600 py-5'
                      : 'text-gray-600 hover:text-primary-600 py-5'
                  }`}
                >
                  Wholesale Home
                </Link>
              )}
            </>
          )}
          {isApplicant && (
            <Link
              to="/wholesale/application-status"
              className={`text-sm font-semibold flex items-center gap-1.5 transition ${
                isActive('/wholesale/application-status')
                  ? 'text-primary-600 border-b-2 border-primary-600 py-5'
                  : 'text-gray-600 hover:text-primary-600 py-5'
              }`}
            >
              <Building2 size={16} /> Application Status
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin/dashboard"
              className="text-sm font-semibold text-purple-700 hover:text-purple-900 py-5"
            >
              Back to Admin Dashboard
            </Link>
          )}
        </nav>

        {/* Right Action Icons & Auth */}
        <div className="hidden md:flex items-center gap-3">
          {/* Notifications */}
          {isAuthenticated && <NotificationDropdown />}

          {/* Cart Icon (hidden for Pending/Rejected Wholesale and Admin) */}
          {!isApplicant && !isAdmin && (
            <Link
              to="/cart"
              className="relative p-2 text-gray-600 hover:text-primary-600 hover:bg-gray-100 rounded-lg transition"
              title="Shopping Cart"
            >
              <ShoppingCart size={22} />
              {visibleCartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-primary-600 text-white font-bold text-xs w-5 h-5 rounded-full flex items-center justify-center shadow-sm">
                  {visibleCartCount > 99 ? '99+' : visibleCartCount}
                </span>
              )}
            </Link>
          )}

          {/* User Status / Login */}
          {isAuthenticated ? (
            <div className="flex items-center gap-3">
              {!isApplicant && !isAdmin && (
                <Link
                  to="/orders"
                  className="text-xs font-bold text-gray-600 hover:text-primary-600 transition px-2 py-1 rounded-lg hover:bg-gray-100"
                >
                  My Orders
                </Link>
              )}
              <Link to={homeRoute}>
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <User size={15} />
                  <span>{user?.name?.split(' ')[0]}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 font-bold uppercase">
                    {isWholesale ? 'Wholesale' : isApplicant ? 'Pending' : user?.role}
                  </span>
                </Button>
              </Link>
              <Button variant="ghost" size="sm" onClick={logout}>
                Sign Out
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="primary" size="sm">
                  Register
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Menu Button */}
        <div className="flex md:hidden items-center gap-1">
          {isAuthenticated && <NotificationDropdown />}
          {!isApplicant && !isAdmin && (
            <Link
              to="/cart"
              className="relative p-2 text-gray-600 hover:text-primary-600 rounded-lg"
            >
              <ShoppingCart size={22} />
              {visibleCartCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-primary-600 text-white font-bold text-xs w-5 h-5 rounded-full flex items-center justify-center">
                  {visibleCartCount}
                </span>
              )}
            </Link>
          )}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-gray-600 hover:text-gray-900 rounded-lg"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 pt-3 pb-6 space-y-3">
          {!isWholesale && !isApplicant && (
            <Link
              to="/shop/retail"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-base font-medium text-gray-800 hover:text-primary-600"
            >
              Retail Clothing
            </Link>
          )}
          {(isWholesale || isAdmin) && (
            <>
              <Link
                to="/shop/wholesale"
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-base font-medium text-gray-800 hover:text-primary-600"
              >
                Wholesale Products
              </Link>
              {isWholesale && (
                <Link
                  to="/wholesale/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block py-2 text-base font-medium text-gray-800 hover:text-primary-600"
                >
                  Wholesale Home
                </Link>
              )}
            </>
          )}
          {isAdmin && (
            <Link
              to="/admin/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-base font-bold text-purple-700 hover:text-purple-900"
            >
              Back to Admin Dashboard
            </Link>
          )}
          {isApplicant && (
            <Link
              to="/wholesale/application-status"
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2 text-base font-medium text-gray-800 hover:text-primary-600"
            >
              Application Status
            </Link>
          )}

          <div className="pt-3 border-t border-gray-100 flex flex-col gap-2">
            {isAuthenticated ? (
              <>
                {!isApplicant && !isAdmin && (
                  <Link
                    to="/orders"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block py-1 text-sm font-bold text-gray-700 hover:text-primary-600"
                  >
                    My Orders &amp; Fulfillment
                  </Link>
                )}
                <Link
                  to={homeRoute}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Button variant="secondary" fullWidth className="gap-2">
                    <User size={16} /> My Portal ({isWholesale ? 'WHOLESALE' : user?.role})
                  </Button>
                </Link>
                <Button variant="ghost" fullWidth onClick={logout}>
                  Sign Out
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="primary" fullWidth>
                    Sign In
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="secondary" fullWidth>
                    Create Account
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
