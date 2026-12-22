// frontend/src/components/common/MobileBottomNav.jsx
// Fixed mobile bottom navigation bar (Reference Image 1) — visible strictly on < lg screens.
// Five items: Home, Menu, Cart (elevated circular ClothMart pink-gold button), Search, Account.

import { Home, LayoutGrid, ShoppingBag, Search, User } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';

export default function MobileBottomNav({
  menuOpen = false,
  searchOpen = false,
  onToggleMenu,
  onToggleSearch,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin, isWholesale, isPendingWholesale, isRejectedWholesale, homeRoute } = useAuth();
  const { totalItems, retailTotalItems, wholesaleTotalItems } = useCart();

  const isApplicant = isPendingWholesale || isRejectedWholesale;
  const cartCount = isWholesale
    ? wholesaleTotalItems
    : isApplicant || isAdmin
    ? 0
    : retailTotalItems || totalItems;

  const isHomeActive =
    !menuOpen &&
    !searchOpen &&
    (location.pathname === '/' ||
      location.pathname === '/shop/retail' ||
      location.pathname === '/shop/wholesale');
  const isCartActive = !menuOpen && !searchOpen && location.pathname === '/cart';
  const isAccountActive =
    !menuOpen &&
    !searchOpen &&
    (location.pathname === '/profile' ||
      location.pathname === '/dashboard' ||
      location.pathname === '/login' ||
      location.pathname === '/admin/dashboard' ||
      location.pathname === '/wholesale/dashboard');

  const itemBtnClass = (active) =>
    `flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold uppercase tracking-wide transition-colors ${
      active ? 'text-pink-300' : 'text-gray-300 hover:text-white'
    }`;

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <div className="pointer-events-auto relative mx-auto max-w-md bg-gray-900/95 backdrop-blur-md text-white rounded-full shadow-2xl border border-white/10 h-[60px] flex items-center px-2">
        {/* 1. HOME */}
        <button
          type="button"
          onClick={() => navigate(homeRoute)}
          className={itemBtnClass(isHomeActive)}
          aria-current={isHomeActive ? 'page' : undefined}
        >
          <Home size={19} strokeWidth={isHomeActive ? 2.2 : 1.8} />
          <span>Home</span>
        </button>

        {/* 2. MENU */}
        <button
          type="button"
          onClick={onToggleMenu}
          className={itemBtnClass(menuOpen)}
          aria-expanded={menuOpen}
          aria-label="Open category menu"
        >
          <LayoutGrid size={19} strokeWidth={menuOpen ? 2.2 : 1.8} />
          <span>Menu</span>
        </button>

        {/* 3. CART (Elevated Center Circular Button) */}
        <div className="flex-1 flex flex-col items-center justify-end relative h-full">
          <button
            type="button"
            onClick={() => navigate(isAdmin ? '/admin/orders' : '/cart')}
            aria-label={isAdmin ? 'View Orders' : `Shopping Cart (${cartCount} items)`}
            className={`absolute -top-5 w-14 h-14 rounded-full bg-gradient-to-br from-pink-600 to-amber-500 text-white shadow-xl border-4 border-gray-50 flex items-center justify-center transition-transform active:scale-95 ${
              isCartActive ? 'ring-2 ring-pink-300' : ''
            }`}
          >
            <ShoppingBag size={22} strokeWidth={2.1} />
            {!isAdmin && !isApplicant && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-gray-900 text-white text-[10px] font-black flex items-center justify-center border-2 border-white">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </button>
          <span
            className={`pb-2 text-[10px] font-bold uppercase tracking-wide ${
              isCartActive ? 'text-pink-300' : 'text-gray-300'
            }`}
          >
            Cart
          </span>
        </div>

        {/* 4. SEARCH */}
        <button
          type="button"
          onClick={onToggleSearch}
          className={itemBtnClass(searchOpen)}
          aria-expanded={searchOpen}
          aria-label="Search products"
        >
          <Search size={19} strokeWidth={searchOpen ? 2.2 : 1.8} />
          <span>Search</span>
        </button>

        {/* 5. ACCOUNT */}
        <button
          type="button"
          onClick={() => {
            if (!isAuthenticated) {
              navigate('/login');
            } else if (isAdmin) {
              navigate('/admin/dashboard');
            } else if (isApplicant) {
              navigate('/wholesale/application-status');
            } else {
              navigate('/profile');
            }
          }}
          className={itemBtnClass(isAccountActive)}
          aria-current={isAccountActive ? 'page' : undefined}
        >
          <User size={19} strokeWidth={isAccountActive ? 2.2 : 1.8} />
          <span>Account</span>
        </button>
      </div>
    </nav>
  );
}
