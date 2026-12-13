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
import NotificationDropdown from './NotificationDropdown.jsx';
import LiveSearchBar from './LiveSearchBar.jsx';

const PRIMARY_NAV_ITEMS = [
  { label: 'Winter', slugs: ['winter-collection', 'sweaters-jackets'] },
  { label: 'Summer', slugs: ['summer-collection'] },
  { label: 'Newborn', slugs: ['newborn-clothing', 'newborn-essentials'] },
  { label: 'Baby Girls', slugs: ['baby-girls'] },
  { label: 'Baby Boys', slugs: ['baby-boys'] },
  { label: 'Baby Shoes', slugs: ['shoes'] },
];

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

  const moreRef = useRef(null);
  const accountRef = useRef(null);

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

    retailService
      .getCategories()
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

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

  // Resolve primary nav items to real DB category objects/slugs
  const primarySlugsUsed = new Set();
  const resolvedPrimaryItems = PRIMARY_NAV_ITEMS.map((item) => {
    const match = categories.find((c) => item.slugs.includes(c.slug));
    if (match) primarySlugsUsed.add(match.slug);
    return {
      label: item.label,
      slug: match?.slug || item.slugs[0],
      id: match?.id || null,
    };
  });

  // Remaining DB categories for the "More" dropdown (respecting showInNav)
  const extraCategories = categories.filter(
    (c) => !primarySlugsUsed.has(c.slug) && c.showInNav !== false
  );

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
      <div className="container-page h-16 flex items-center justify-between gap-4">
        {/* LEFT: Brand Logo */}
        <Link to={homeRoute} className="flex items-center gap-2.5 shrink-0 group">
          <div className="w-9 h-9 bg-primary-600 rounded-xl flex items-center justify-center text-white shadow-sm group-hover:bg-primary-700 transition">
            <ShoppingBag size={19} strokeWidth={2} />
          </div>
          <span className="text-xl font-black text-gray-900 tracking-tight">
            Cloth<span className="text-primary-600">Mart</span>
          </span>
        </Link>

        {/* CENTER: Centered Product Categories (Desktop & Tablet) */}
        <nav className="hidden lg:flex items-center justify-center gap-5 xl:gap-6 flex-1 min-w-0" aria-label="Primary Categories">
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
                    key={item.label}
                    type="button"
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

        {/* RIGHT: 4 Action Icons (Search, Wishlist, Cart, Account) + Mobile Hamburger */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {isAuthenticated && <NotificationDropdown />}

          {/* 1. Search Icon */}
          {!isApplicant && (
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search products"
              className="p-2 text-gray-700 hover:text-primary-600 hover:bg-gray-100 rounded-full transition"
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

          {/* 3. Shopping Bag / Cart Icon with Dynamic Count */}
          {!isApplicant && !isAdmin && (
            <Link
              to="/cart"
              aria-label="Shopping Cart"
              className="relative p-2 text-gray-700 hover:text-primary-600 hover:bg-gray-100 rounded-full transition flex items-center gap-1"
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

          {/* Mobile / Tablet Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden p-2 text-gray-700 hover:text-gray-900 rounded-lg"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* YUSHA-Style Live Search Bar & Autocomplete Dropdown */}
      <LiveSearchBar
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        isWholesale={isWholesaleContext}
      />

      {/* Mobile & Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-gray-200 bg-white px-4 pt-3 pb-6 space-y-2 max-h-[80vh] overflow-y-auto">
          {!isApplicant && (
            <>
              <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-2 pt-1">
                {isWholesaleContext ? 'Wholesale Categories' : 'Categories'}
              </div>
              {resolvedPrimaryItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleCategoryClick(item.slug, item.id)}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-800 hover:bg-primary-50 hover:text-primary-600 transition"
                >
                  {item.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setMobileMoreOpen((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-800 hover:bg-gray-50"
              >
                <span>More Categories</span>
                <ChevronDown size={16} className={`transition-transform ${mobileMoreOpen ? 'rotate-180' : ''}`} />
              </button>

              {mobileMoreOpen && (
                <div className="pl-4 space-y-1 border-l-2 border-primary-100 ml-3">
                  {extraCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryClick(cat.slug, cat.id)}
                      className="w-full text-left px-3 py-2 text-xs font-semibold text-gray-700 hover:text-primary-600"
                    >
                      {cat.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleFilterShortcut('newArrival=true')}
                    className="w-full text-left px-3 py-2 text-xs font-bold text-primary-700"
                  >
                    {isWholesaleContext ? 'New Wholesale Lots' : 'New Arrivals'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFilterShortcut('onSale=true')}
                    className="w-full text-left px-3 py-2 text-xs font-bold text-rose-600"
                  >
                    {isWholesaleContext ? 'Bulk Discount Offers' : 'Sale / Discount Products'}
                  </button>
                </div>
              )}
            </>
          )}

          {(isWholesale || isAdmin) && (
            <>
              <Link
                to="/shop/wholesale"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-800 hover:bg-primary-50"
              >
                Wholesale Home
              </Link>
              <Link
                to="/wholesale/shop"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-primary-700 hover:bg-primary-50"
              >
                Wholesale Shop All
              </Link>
            </>
          )}

          {isWholesale && (
            <Link
              to="/wholesale/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-gray-800 hover:bg-primary-50"
            >
              Wholesale Dashboard
            </Link>
          )}

          {isAdmin && (
            <Link
              to="/admin/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm font-bold text-purple-700 hover:bg-purple-50"
            >
              Admin Dashboard
            </Link>
          )}

          <div className="pt-3 border-t border-gray-100 space-y-1">
            <Link
              to="/track-order"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-gray-700 hover:text-primary-600"
            >
              <Truck size={16} /> Track Order
            </Link>
            {!isApplicant && !isAdmin && (
              <Link
                to="/wishlist"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-gray-700 hover:text-primary-600"
              >
                <Heart size={16} /> Wishlist ({wishlistCount})
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
