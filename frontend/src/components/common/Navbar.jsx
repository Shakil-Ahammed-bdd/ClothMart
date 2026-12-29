// frontend/src/components/common/Navbar.jsx
// YUSHA-inspired clean 3-zone navigation bar for ClothMart:
// Left: Brand Logo | Center: Product Categories + Interactive "More" Dropdown | Right: Search, Wishlist, Cart, Account

import { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Heart,
  User,
  Search,
  Menu,
  X,
  ChevronDown,
  Building2,
  Truck,
  Package,
  LogOut,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';
import { getStorefrontConfig } from '../../services/storefrontService.js';
import * as retailService from '../../features/retail/services/retailService.js';
import * as wholesaleService from '../../features/wholesale/services/wholesaleService.js';
import LiveSearchBar from './LiveSearchBar.jsx';
import ClothMartLogo from './ClothMartLogo.jsx';
import MobileBottomNav from './MobileBottomNav.jsx';
import MobileMenuDrawer from './MobileMenuDrawer.jsx';

const MAX_DESKTOP_NAV_CATEGORIES = 6;

const estimateCategoryItemWidth = (label = '') =>
  Math.min(180, Math.max(76, label.length * 8.2 + 24));

const computeVisibleCategoryCount = (containerWidth, items, reservedWidth = 100) => {
  if (!Array.isArray(items) || items.length === 0) return 0;
  if (!containerWidth || containerWidth <= 0) {
    return Math.min(items.length, MAX_DESKTOP_NAV_CATEGORIES);
  }
  const available = Math.max(0, containerWidth - reservedWidth);
  let used = 0;
  let count = 0;
  for (let i = 0; i < items.length && count < MAX_DESKTOP_NAV_CATEGORIES; i += 1) {
    const itemWidth = estimateCategoryItemWidth(items[i].name);
    const gap = count > 0 ? 22 : 0;
    if (used + gap + itemWidth <= available) {
      used += gap + itemWidth;
      count += 1;
    } else {
      break;
    }
  }
  return Math.max(items.length > 0 ? 1 : 0, count);
};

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
  const { count: wishlistCount } = useWishlist();
  const location = useLocation();
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [promo, setPromo] = useState({
    enabled: true,
    text: 'Free Inside Dhaka Delivery on Retail Orders over ৳1,500 • Easy 7-Day Size Exchange',
  });

  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [navWidth, setNavWidth] = useState(0);

  const moreRef = useRef(null);
  const accountRef = useRef(null);
  const navContainerRef = useRef(null);

  const isApplicant = isPendingWholesale || isRejectedWholesale;
  const isWholesaleContext =
    isWholesale ||
    (isAdmin &&
      (location.pathname.startsWith('/shop/wholesale') ||
        location.pathname.startsWith('/wholesale')));
  const visibleCartCount = isWholesale
    ? wholesaleTotalItems
    : isApplicant || isAdmin
    ? 0
    : retailTotalItems || totalItems;

  useEffect(() => {
    getStorefrontConfig()
      .then((res) => {
        if (res.data) {
          setPromo({
            enabled: res.data.announcementEnabled !== false,
            text: res.data.announcementText || 'Free Inside Dhaka Delivery on Retail Orders over ৳1,500',
          });
        }
      })
      .catch(() => {});
  }, []);

  // Dynamically load storefront-scoped categories (and refresh when Admin updates categories)
  useEffect(() => {
    if (isApplicant) {
      setCategories([]);
      return;
    }
    let active = true;
    const loadCategories = () => {
      const request = isWholesaleContext
        ? wholesaleService.getWholesaleCategories()
        : retailService.getCategories();
      request
        .then((res) => {
          if (!active) return;
          setCategories(Array.isArray(res.data) ? res.data : []);
        })
        .catch(() => {
          if (active) setCategories([]);
        });
    };

    loadCategories();
    window.addEventListener('clothmart:categories-updated', loadCategories);
    return () => {
      active = false;
      window.removeEventListener('clothmart:categories-updated', loadCategories);
    };
  }, [isApplicant, isWholesaleContext]);

  // Measure actual available width of the centered <nav> for responsive overflow handling
  useEffect(() => {
    const el = navContainerRef.current;
    if (!el) return;
    const updateWidth = () => setNavWidth(el.clientWidth || 0);
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [isApplicant]);

  // Close dropdowns on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (moreRef.current && !moreRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setAccountOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Build deduplicated, dynamic Navbar category list strictly from DB categories with showInNav !== false
  const seenIds = new Set();
  const seenSlugs = new Set();
  const navEligibleCategories = categories
    .filter((cat) => {
      if (!cat || cat.showInNav === false) return false;
      if (isWholesaleContext && cat.showOnWholesale === false) return false;
      if (!isWholesaleContext && cat.showOnRetail === false) return false;
      const slugKey = String(cat.slug || '').toLowerCase();
      if (seenIds.has(cat.id) || (slugKey && seenSlugs.has(slugKey))) return false;
      seenIds.add(cat.id);
      if (slugKey) seenSlugs.add(slugKey);
      return true;
    })
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || (a.id ?? 0) - (b.id ?? 0));

  const reservedForExtras = isWholesale || isAdmin ? 200 : 100;
  const visibleCount = computeVisibleCategoryCount(
    navWidth,
    navEligibleCategories,
    reservedForExtras
  );
  const resolvedPrimaryItems = navEligibleCategories.slice(0, visibleCount).map((cat) => ({
    label: cat.name,
    slug: cat.slug,
    id: cat.id,
  }));
  const extraCategories = navEligibleCategories.slice(visibleCount);

  const searchParams = new URLSearchParams(location.search);
  const activeCategoryParam = searchParams.get('category') || '';
  const activeCategoryRouteSlug = location.pathname.startsWith('/category/')
    ? decodeURIComponent(location.pathname.replace('/category/', '').split('/')[0])
    : '';
  const isNewArrivalActive = searchParams.get('newArrival') === 'true';
  const isSaleActive = searchParams.get('onSale') === 'true';

  const handleCategoryClick = (slug, id) => {
    setMoreOpen(false);
    setMobileMenuOpen(false);
    if (isWholesaleContext && id) {
      navigate(`/wholesale/shop?categoryId=${id}`);
      return;
    }
    navigate(`/category/${encodeURIComponent(slug)}`);
  };

  const handleFilterShortcut = (queryStr) => {
    setMoreOpen(false);
    setMobileMenuOpen(false);
    navigate(`${isWholesaleContext ? '/wholesale/shop' : '/shop'}?${queryStr}`);
  };

  const navUnderlineClass = (active) =>
    `relative py-2 text-[13px] font-semibold uppercase tracking-wide whitespace-nowrap transition-colors duration-200 ${
      active ? 'text-primary-600' : 'text-gray-700 hover:text-primary-600'
    } after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-full after:bg-primary-600 after:transition-transform after:duration-200 after:origin-center ${
      active ? 'after:scale-x-100' : 'after:scale-x-0 hover:after:scale-x-100'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
      {/* Promotional Announcement Bar */}
      {promo.enabled && promo.text && !isAdmin && (
        <div className="bg-gradient-to-r from-primary-700 via-primary-600 to-accent-600 text-white text-[11px] sm:text-xs font-medium py-1.5 px-4 text-center">
          {promo.text}
        </div>
      )}

      {/* Main Single-Row Horizontal Navigation */}
      <div className="container-page h-16 sm:h-[70px] flex items-center justify-between gap-4">
        {/* LEFT: Brand Logo */}
        <Link
          to={homeRoute}
          className="flex items-center shrink-0 group"
        >
          <ClothMartLogo
            variant="horizontal"
            size="md"
            tone="light"
            subtitle={isWholesaleContext ? 'Wholesale Portal' : ''}
          />
        </Link>

        {/* CENTER: Centered Product Categories (Desktop & Tablet) */}
        <nav
          ref={navContainerRef}
          className="hidden lg:flex items-center justify-center gap-5 xl:gap-6 flex-1 min-w-0"
          aria-label="Primary Categories"
        >
          {!isApplicant && (
            <>
              {resolvedPrimaryItems.map((item) => {
                const isActiveCat =
                  activeCategoryRouteSlug === item.slug ||
                  ((location.pathname === '/' || location.pathname === '/shop/retail') &&
                    activeCategoryParam === item.slug) ||
                  (isWholesaleContext &&
                    location.pathname === '/wholesale/shop' &&
                    item.id &&
                    searchParams.get('categoryId') === String(item.id));
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => { if (!isWholesaleContext) retailService.prefetchCategory(item.slug); }}
                    onFocus={() => { if (!isWholesaleContext) retailService.prefetchCategory(item.slug); }}
                    onClick={() => handleCategoryClick(item.slug, item.id)}
                    className={navUnderlineClass(isActiveCat)}
                  >
                    {item.label}
                  </button>
                );
              })}

              {/* Interactive "More" Dropdown */}
              <div className="relative" ref={moreRef}>
                <button
                  type="button"
                  onClick={() => setMoreOpen((v) => !v)}
                  aria-expanded={moreOpen}
                  aria-haspopup="true"
                  className={`${navUnderlineClass(moreOpen || isNewArrivalActive || isSaleActive)} inline-flex items-center gap-1`}
                >
                  <span>More</span>
                  <ChevronDown
                    size={14}
                    strokeWidth={2}
                    className={`transition-transform duration-200 ${moreOpen ? 'rotate-180' : ''}`}
                  />
                </button>

                {moreOpen && (
                  <div
                    role="menu"
                    className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-64 bg-white border border-gray-200 rounded-2xl shadow-xl py-2.5 z-50 animate-fade-in"
                  >
                    <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      {isWholesaleContext ? 'More Wholesale Categories' : 'More Categories'}
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {extraCategories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          role="menuitem"
                          onMouseEnter={() => { if (!isWholesaleContext) retailService.prefetchCategory(cat.slug); }}
                          onFocus={() => { if (!isWholesaleContext) retailService.prefetchCategory(cat.slug); }}
                          onClick={() => handleCategoryClick(cat.slug, cat.id)}
                          className={`w-full text-left px-4 py-2 text-xs font-semibold transition flex items-center justify-between ${
                            activeCategoryRouteSlug === cat.slug || activeCategoryParam === cat.slug
                              ? 'bg-primary-50 text-primary-700'
                              : 'text-gray-700 hover:bg-gray-50 hover:text-primary-600'
                          }`}
                        >
                          <span>{cat.name}</span>
                        </button>
                      ))}
                    </div>

                    <div className="my-1.5 border-t border-gray-100" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMoreOpen(false);
                        navigate(isWholesaleContext ? '/wholesale/shop' : '/shop');
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-gray-900 hover:bg-gray-50 flex items-center gap-2 transition"
                    >
                      <ShoppingBag size={14} /> {isWholesaleContext ? 'Shop All Wholesale Lots' : 'Shop All Products'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleFilterShortcut('newArrival=true')}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-primary-700 hover:bg-primary-50 flex items-center gap-2 transition"
                    >
                      <Sparkles size={14} /> {isWholesaleContext ? 'New Wholesale Lots' : 'New Arrivals'}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => handleFilterShortcut('onSale=true')}
                      className="w-full text-left px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition"
                    >
                      <Tag size={14} /> {isWholesaleContext ? 'Bulk Discount Offers' : 'Sale / Discount Products'}
                    </button>
                    {isWholesale && (
                      <Link
                        to="/wholesale/dashboard"
                        role="menuitem"
                        onClick={() => setMoreOpen(false)}
                        className="w-full text-left px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 flex items-center gap-2 transition border-t border-gray-100 mt-1 pt-2"
                      >
                        <Building2 size={14} /> Wholesale Dashboard
                      </Link>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {(isWholesale || isAdmin) && (
            <Link
              to="/wholesale/shop"
              className={navUnderlineClass(location.pathname === '/wholesale/shop')}
            >
              <span className="inline-flex items-center gap-1.5">
                <Building2 size={15} /> Shop All
              </span>
            </Link>
          )}

          {isApplicant && (
            <Link
              to="/wholesale/application-status"
              className={navUnderlineClass(location.pathname === '/wholesale/application-status')}
            >
              Application Status
            </Link>
          )}
        </nav>

        {/* RIGHT: Mobile (Wishlist, Account) | Desktop (Search, Wishlist, Cart, Account) */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {/* 1. Search Icon (Desktop only; mobile uses bottom nav Search) */}
          {!isApplicant && (
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search products"
              className="hidden lg:inline-flex p-2 text-gray-700 hover:text-primary-600 hover:bg-gray-100 rounded-full transition"
            >
              <Search size={20} strokeWidth={1.75} />
            </button>
          )}

          {/* 2. Wishlist Icon with Dynamic Count */}
          {!isApplicant && !isAdmin && (
            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative p-2 text-gray-700 hover:text-primary-600 hover:bg-gray-100 rounded-full transition flex items-center gap-1"
            >
              <Heart size={20} strokeWidth={1.75} />
              <span className="text-[11px] font-bold text-gray-700 hidden sm:inline">
                {wishlistCount}
              </span>
              {wishlistCount > 0 && (
                <span className="sm:hidden absolute top-0.5 right-0.5 bg-primary-600 text-white font-bold text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                  {wishlistCount > 99 ? '99+' : wishlistCount}
                </span>
              )}
            </Link>
          )}

          {/* 3. Shopping Bag / Cart Icon (Desktop only; mobile uses elevated bottom nav Cart) */}
          {!isApplicant && !isAdmin && (
            <Link
              to="/cart"
              aria-label="Shopping Cart"
              className="hidden lg:flex relative p-2 text-gray-700 hover:text-primary-600 hover:bg-gray-100 rounded-full transition items-center gap-1"
            >
              <ShoppingBag size={20} strokeWidth={1.75} />
              <span className="text-[11px] font-bold text-gray-700 hidden sm:inline">
                ({visibleCartCount})
              </span>
              {visibleCartCount > 0 && (
                <span className="sm:hidden absolute top-0.5 right-0.5 bg-primary-600 text-white font-bold text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                  {visibleCartCount > 99 ? '99+' : visibleCartCount}
                </span>
              )}
            </Link>
          )}

          {/* 4. Account / User Icon Dropdown */}
          <div className="relative" ref={accountRef}>
            <button
              type="button"
              onClick={() => setAccountOpen((v) => !v)}
              aria-label="Account menu"
              aria-expanded={accountOpen}
              className="p-2 text-gray-700 hover:text-primary-600 hover:bg-gray-100 rounded-full transition flex items-center gap-1.5"
            >
              <User size={20} strokeWidth={1.75} />
            </button>

            {accountOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2.5 w-64 bg-white border border-gray-100 rounded-2xl shadow-2xl overflow-hidden z-50 animate-fade-in"
              >
                {isAuthenticated ? (
                  <>
                    {/* Compact Profile Header */}
                    <div className="px-4 py-3.5 bg-gray-50/80 border-b border-gray-100 flex items-center gap-3">
                      {user?.avatar ? (
                        <img
                          src={user.avatar}
                          alt={user.name}
                          className="w-10 h-10 rounded-full object-cover border border-gray-200 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-sm shrink-0">
                          {(user?.name || 'U').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-gray-900 truncate">{user?.name}</p>
                        <p className="text-[11px] text-gray-500 truncate">{user?.email}</p>
                        <span className="inline-block mt-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary-50 text-primary-700">
                          {isWholesale
                            ? 'Wholesale'
                            : isApplicant
                            ? 'Pending Wholesale'
                            : isAdmin
                            ? 'Admin'
                            : 'Customer'}
                        </span>
                      </div>
                    </div>

                    {/* Primary Menu Options */}
                    <div className="py-1.5">
                      {!isApplicant && (
                        <Link
                          to="/profile"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-primary-600 transition"
                        >
                          <User size={15} className="text-gray-400" />
                          <span>My Profile</span>
                        </Link>
                      )}

                      {!isApplicant && !isAdmin && (
                        <>
                          <Link
                            to="/orders"
                            role="menuitem"
                            onClick={() => setAccountOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-primary-600 transition"
                          >
                            <Package size={15} className="text-gray-400" />
                            <span>My Orders</span>
                          </Link>
                          <Link
                            to="/wishlist"
                            role="menuitem"
                            onClick={() => setAccountOpen(false)}
                            className="flex items-center justify-between px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-primary-600 transition"
                          >
                            <span className="flex items-center gap-3">
                              <Heart size={15} className="text-gray-400" />
                              <span>Wishlist</span>
                            </span>
                            <span className="text-[11px] font-semibold bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full">
                              {wishlistCount}
                            </span>
                          </Link>
                        </>
                      )}

                      {isAdmin && (
                        <Link
                          to="/admin/dashboard"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-xs font-semibold text-purple-700 hover:bg-purple-50 transition"
                        >
                          <ShieldCheck size={15} />
                          <span>Admin Dashboard</span>
                        </Link>
                      )}
                    </div>

                    {/* Separated Sign Out */}
                    <div className="border-t border-gray-100 py-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountOpen(false);
                          logout();
                          navigate('/');
                        }}
                        className="w-full flex items-center gap-3 px-4 py-2.5 text-xs font-medium text-red-600 hover:bg-red-50 transition text-left"
                      >
                        <LogOut size={15} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="px-4 py-3 bg-gray-50/80 border-b border-gray-100 text-xs font-bold text-gray-900">
                      Welcome to ClothMart
                    </div>
                    <div className="py-1.5">
                      <Link
                        to="/login"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="block px-4 py-2.5 text-xs font-medium text-gray-700 hover:bg-gray-50 hover:text-primary-600 transition"
                      >
                        Sign In
                      </Link>
                      <Link
                        to="/register"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="block px-4 py-2.5 text-xs font-semibold text-primary-600 hover:bg-primary-50 transition"
                      >
                        Create Account
                      </Link>
                      <Link
                        to="/track-order"
                        role="menuitem"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium text-gray-600 hover:bg-gray-50 border-t border-gray-100 transition"
                      >
                        <Truck size={14} className="text-gray-400" /> Track Order
                      </Link>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Search Bar & Autocomplete Dropdown */}
      <LiveSearchBar
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        isWholesale={isWholesaleContext}
      />

      {/* Mobile Menu Slide-Over Drawer (Reference Image 2) */}
      <MobileMenuDrawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        categories={navEligibleCategories}
        isWholesaleContext={isWholesaleContext}
        onSelectCategory={handleCategoryClick}
        onFilterShortcut={handleFilterShortcut}
      />

      {/* Mobile Fixed Bottom Navigation Bar (Reference Image 1) */}
      <MobileBottomNav
        menuOpen={mobileMenuOpen}
        searchOpen={searchOpen}
        onToggleMenu={() => {
          setSearchOpen(false);
          setMobileMenuOpen((v) => !v);
        }}
        onToggleSearch={() => {
          setMobileMenuOpen(false);
          setSearchOpen((v) => !v);
        }}
      />
    </header>
  );
}
