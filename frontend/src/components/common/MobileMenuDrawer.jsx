// frontend/src/components/common/MobileMenuDrawer.jsx
// Slide-over mobile navigation menu drawer (Reference Image 2) — strictly < lg screens.
// Top pink-gold user profile card -> dynamic DB categories list -> Quick Links section.

import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, User, ChevronRight, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';

export default function MobileMenuDrawer({
  isOpen,
  onClose,
  categories = [],
  isWholesaleContext = false,
  onSelectCategory,
  onFilterShortcut,
}) {
  const navigate = useNavigate();
  const {
    user,
    isAuthenticated,
    isAdmin,
    isWholesale,
    isPendingWholesale,
    isRejectedWholesale,
    logout,
  } = useAuth();
  const isApplicant = isPendingWholesale || isRejectedWholesale;
  const { count: wishlistCount } = useWishlist();
  const [expandedId, setExpandedId] = useState(null);

  // Lock background page scroll & support Escape key while drawer is open
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const handleLink = (to) => {
    onClose();
    navigate(to);
  };

  return (
    <div
      className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-300 ${
        isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
      }`}
      aria-hidden={!isOpen}
    >
      {/* Semi-transparent Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Floating Close (X) Button outside drawer (matches Reference Image 2) */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close mobile menu"
        className={`absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-opacity ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <X size={22} />
      </button>

      {/* Slide-in Left Drawer Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Storefront navigation menu"
        className={`relative z-10 h-full w-[82vw] max-w-[320px] bg-white shadow-2xl flex flex-col overflow-y-auto px-4 pt-5 pb-10 transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top User Profile Banner Card (matches Reference Image 2) */}
        <div className="rounded-2xl bg-gradient-to-r from-pink-600 to-amber-500 text-white p-4 shadow-md flex items-center gap-3 mb-5 shrink-0">
          <div className="w-11 h-11 rounded-full bg-white/95 text-pink-600 flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
            {isAuthenticated && user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              <User size={22} strokeWidth={2} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {isAuthenticated ? (
              <>
                <p className="text-sm font-bold leading-tight truncate">{user?.name}</p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    logout();
                    navigate('/');
                  }}
                  className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-white/90 hover:text-white underline-offset-2 hover:underline"
                >
                  <LogOut size={12} /> Logout
                </button>
              </>
            ) : (
              <>
                <p className="text-sm font-bold leading-tight">Welcome to ClothMart</p>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-white/95">
                  <button
                    type="button"
                    onClick={() => handleLink('/login')}
                    className="font-semibold underline underline-offset-2"
                  >
                    Sign In
                  </button>
                  <span className="opacity-70">/</span>
                  <button
                    type="button"
                    onClick={() => handleLink('/register')}
                    className="font-semibold underline underline-offset-2"
                  >
                    Register
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Stacked Dynamic Categories Card (matches Reference Image 2) */}
        {!isApplicant && (
          <div className="rounded-2xl bg-gray-50/90 border border-gray-100 divide-y divide-gray-200/70 overflow-hidden mb-6 shrink-0">
            {categories.length === 0 ? (
              <div className="px-4 py-4 text-xs text-gray-500">
                No categories available yet.
              </div>
            ) : (
              categories.map((cat) => {
                const hasChildren = Array.isArray(cat.children) && cat.children.length > 0;
                const isExpanded = expandedId === cat.id;
                return (
                  <div key={cat.id}>
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectCategory(cat.slug, cat.id);
                        }}
                        className="flex-1 text-left px-4 py-3 text-[13px] font-semibold text-gray-800 hover:text-pink-600 transition"
                      >
                        {cat.name}
                      </button>
                      {hasChildren && (
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : cat.id)}
                          aria-label={`Toggle ${cat.name} subcategories`}
                          className="px-3 py-3 text-gray-400 hover:text-pink-600"
                        >
                          <ChevronRight
                            size={16}
                            className={`transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                          />
                        </button>
                      )}
                    </div>
                    {hasChildren && isExpanded && (
                      <div className="bg-white divide-y divide-gray-100 pl-6">
                        {cat.children.map((child) => (
                          <button
                            key={child.id}
                            type="button"
                            onClick={() => {
                              onClose();
                              onSelectCategory(child.slug, child.id);
                            }}
                            className="w-full text-left px-3 py-2.5 text-xs font-medium text-gray-600 hover:text-pink-600"
                          >
                            {child.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Quick Links Section (matches Reference Image 2) */}
        <div className="space-y-3">
          <div>
            <h3 className="text-base font-bold text-gray-800">Quick Links</h3>
            <div className="w-10 h-[3px] rounded-full bg-gradient-to-r from-pink-600 to-amber-500 mt-1.5" />
          </div>

          <div className="space-y-2">
            {!isApplicant && (
              <>
                <button
                  type="button"
                  onClick={() => handleLink(isWholesaleContext ? '/wholesale/shop' : '/shop')}
                  className="w-full text-left px-4 py-3 rounded-xl bg-gray-50 hover:bg-pink-50 text-[13px] font-medium text-gray-800 hover:text-pink-700 transition"
                >
                  {isWholesaleContext ? 'Wholesale Shop All' : 'Shop All Products'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onFilterShortcut('newArrival=true');
                  }}
                  className="w-full text-left px-4 py-3 rounded-xl bg-gray-50 hover:bg-pink-50 text-[13px] font-medium text-gray-800 hover:text-pink-700 transition"
                >
                  {isWholesaleContext ? 'New Wholesale Lots' : 'New Arrivals'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onFilterShortcut('onSale=true');
                  }}
                  className="w-full text-left px-4 py-3 rounded-xl bg-gray-50 hover:bg-pink-50 text-[13px] font-medium text-rose-600 transition"
                >
                  {isWholesaleContext ? 'Bulk Discount Offers' : 'Sale / Discount Offers'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => handleLink('/track-order')}
              className="w-full text-left px-4 py-3 rounded-xl bg-gray-50 hover:bg-pink-50 text-[13px] font-medium text-gray-800 hover:text-pink-700 transition"
            >
              Track Order
            </button>

            {isWholesale && (
              <Link
                to="/wholesale/dashboard"
                onClick={onClose}
                className="block px-4 py-3 rounded-xl bg-gray-50 hover:bg-pink-50 text-[13px] font-medium text-gray-800 hover:text-pink-700 transition"
              >
                Wholesale Dashboard
              </Link>
            )}

            {isAdmin && (
              <>
                <Link
                  to="/shop/retail"
                  onClick={onClose}
                  className="block px-4 py-3 rounded-xl bg-gray-50 hover:bg-pink-50 text-[13px] font-medium text-gray-800 transition"
                >
                  Retail Storefront
                </Link>
                <Link
                  to="/shop/wholesale"
                  onClick={onClose}
                  className="block px-4 py-3 rounded-xl bg-gray-50 hover:bg-pink-50 text-[13px] font-medium text-gray-800 transition"
                >
                  Wholesale Portal
                </Link>
                <Link
                  to="/admin/dashboard"
                  onClick={onClose}
                  className="block px-4 py-3 rounded-xl bg-purple-50 text-[13px] font-bold text-purple-700 transition"
                >
                  Admin Dashboard
                </Link>
              </>
            )}

            {isAuthenticated && !isApplicant && !isAdmin && (
              <>
                <Link
                  to="/orders"
                  onClick={onClose}
                  className="block px-4 py-3 rounded-xl bg-gray-50 hover:bg-pink-50 text-[13px] font-medium text-gray-800 transition"
                >
                  My Orders
                </Link>
                <Link
                  to="/wishlist"
                  onClick={onClose}
                  className="block px-4 py-3 rounded-xl bg-gray-50 hover:bg-pink-50 text-[13px] font-medium text-gray-800 transition"
                >
                  Wishlist ({wishlistCount})
                </Link>
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
