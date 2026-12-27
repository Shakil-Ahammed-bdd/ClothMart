// frontend/src/routes/index.jsx
// Central route configuration for ClothMart with route-level code splitting (React.lazy + Suspense).
// Keeps initial customer storefront bundle small by splitting Admin, Wholesale, Auth, and secondary routes.

import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts & Guards (eager — tiny shell needed immediately)
import PublicLayout from '../layouts/PublicLayout.jsx';
import Loader from '../components/common/Loader.jsx';
import ProtectedRoute, {
  GuestOrRetailRoute,
  WholesaleApplicantRoute,
  PublicAuthRoute,
  SuperAdminRoute,
} from '../components/common/ProtectedRoute.jsx';

// Primary landing page & Cart (eager for instant 0ms navigation)
import RetailShopPage from '../features/retail/pages/RetailShopPage.jsx';
import CartPage from '../features/cart/pages/CartPage.jsx';

// Lazy-loaded Storefront & Customer Pages
const AdminLayout = lazy(() => import('../layouts/AdminLayout.jsx'));
const RetailProductDetailsPage = lazy(() => import('../features/retail/pages/RetailProductDetailsPage.jsx'));
const CategoryLandingPage = lazy(() => import('../features/retail/pages/CategoryLandingPage.jsx'));
const ShopPage = lazy(() => import('../features/retail/pages/ShopPage.jsx'));
const WholesaleShopPage = lazy(() => import('../features/wholesale/pages/WholesaleShopPage.jsx'));
const WholesaleShopAllPage = lazy(() => import('../features/wholesale/pages/WholesaleShopAllPage.jsx'));
const WholesaleProductDetailsPage = lazy(() => import('../features/wholesale/pages/WholesaleProductDetailsPage.jsx'));
const WholesaleApplyPage = lazy(() => import('../features/wholesale/pages/WholesaleApplyPage.jsx'));
const WholesaleApplicationStatusPage = lazy(() => import('../features/wholesale/pages/WholesaleApplicationStatusPage.jsx'));
const CheckoutPage = lazy(() => import('../features/checkout/pages/CheckoutPage.jsx'));
const CustomerOrdersPage = lazy(() => import('../features/customer/pages/CustomerOrdersPage.jsx'));
const WishlistPage = lazy(() => import('../features/customer/pages/WishlistPage.jsx'));
const TrackOrderPage = lazy(() => import('../features/customer/pages/TrackOrderPage.jsx'));
const ReturnRequestsPage = lazy(() => import('../features/customer/pages/ReturnRequestsPage.jsx'));
const ContactSupportPage = lazy(() => import('../pages/public/ContactSupportPage.jsx'));
const CustomerDashboard = lazy(() => import('../features/customer/pages/CustomerDashboard.jsx'));
const WholesaleDashboard = lazy(() => import('../features/wholesale/pages/WholesaleDashboard.jsx'));

// Named policy pages
const AboutUsPage = lazy(() => import('../pages/public/InfoPolicyPages.jsx').then((m) => ({ default: m.AboutUsPage })));
const FaqPage = lazy(() => import('../pages/public/InfoPolicyPages.jsx').then((m) => ({ default: m.FaqPage })));
const ShippingPolicyPage = lazy(() => import('../pages/public/InfoPolicyPages.jsx').then((m) => ({ default: m.ShippingPolicyPage })));
const ReturnPolicyPage = lazy(() => import('../pages/public/InfoPolicyPages.jsx').then((m) => ({ default: m.ReturnPolicyPage })));
const ExchangePolicyPage = lazy(() => import('../pages/public/InfoPolicyPages.jsx').then((m) => ({ default: m.ExchangePolicyPage })));
const RefundPolicyPage = lazy(() => import('../pages/public/InfoPolicyPages.jsx').then((m) => ({ default: m.RefundPolicyPage })));
const TermsPage = lazy(() => import('../pages/public/InfoPolicyPages.jsx').then((m) => ({ default: m.TermsPage })));
const PrivacyPage = lazy(() => import('../pages/public/InfoPolicyPages.jsx').then((m) => ({ default: m.PrivacyPage })));

// Lazy-loaded Auth Pages
const LoginPage = lazy(() => import('../pages/auth/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage.jsx'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage.jsx'));
const VerifyOtpPage = lazy(() => import('../pages/auth/VerifyOtpPage.jsx'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage.jsx'));
const NotFoundPage = lazy(() => import('../pages/public/NotFoundPage.jsx'));

// Lazy-loaded Admin Suite (never downloaded by public shoppers)
const DashboardOverview = lazy(() => import('../features/admin/pages/DashboardOverview.jsx'));
const WholesaleApplicationsPage = lazy(() => import('../features/admin/pages/WholesaleApplicationsPage.jsx'));
const ProductsPage = lazy(() => import('../features/admin/pages/ProductsPage.jsx'));
const CategoriesPage = lazy(() => import('../features/admin/pages/CategoriesPage.jsx'));
const InventoryPage = lazy(() => import('../features/admin/pages/InventoryPage.jsx'));
const CustomersPage = lazy(() => import('../features/admin/pages/CustomersPage.jsx'));
const WholesaleCustomersPage = lazy(() => import('../features/admin/pages/WholesaleCustomersPage.jsx'));
const OrdersPage = lazy(() => import('../features/admin/pages/OrdersPage.jsx'));
const AdminPreOrdersPage = lazy(() => import('../features/admin/pages/AdminPreOrdersPage.jsx'));
const AdminManagementPage = lazy(() => import('../features/admin/pages/AdminManagementPage.jsx'));
const AnalyticsPage = lazy(() => import('../features/admin/pages/AnalyticsPage.jsx'));
const AdminSettingsPage = lazy(() => import('../features/admin/pages/AdminSettingsPage.jsx'));
const AdminEngagementPage = lazy(() => import('../features/admin/pages/AdminEngagementPage.jsx'));
const AdminSupportChatPage = lazy(() => import('../features/admin/pages/AdminSupportChatPage.jsx'));
const AdminCouponsPage = lazy(() => import('../features/admin/pages/AdminCouponsPage.jsx'));
const AdminDeliveryPage = lazy(() => import('../features/admin/pages/AdminDeliveryPage.jsx'));
const AdminFinancePage = lazy(() => import('../features/admin/pages/AdminFinancePage.jsx'));
const BusinessFinancePage = lazy(() => import('../features/admin/pages/BusinessFinancePage.jsx'));
const AdminWebsiteContentPage = lazy(() => import('../features/admin/pages/AdminWebsiteContentPage.jsx'));
const AdminBannersPage = lazy(() => import('../features/admin/pages/AdminBannersPage.jsx'));
const AdminAuditLogsPage = lazy(() => import('../features/admin/pages/AdminAuditLogsPage.jsx'));

export default function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <Loader message="Loading..." />
        </div>
      }
    >
      <Routes>
        {/* ── Public Storefront Routes (Wrapped in PublicLayout with Navbar & Footer) ── */}
        <Route element={<PublicLayout />}>
          <Route
            path="/"
            element={
              <GuestOrRetailRoute>
                <RetailShopPage />
              </GuestOrRetailRoute>
            }
          />
          <Route
            path="/shop/retail"
            element={
              <GuestOrRetailRoute>
                <RetailShopPage />
              </GuestOrRetailRoute>
            }
          />
          <Route
            path="/shop/retail/:slug"
            element={
              <GuestOrRetailRoute>
                <RetailProductDetailsPage />
              </GuestOrRetailRoute>
            }
          />
          <Route path="/category/:slug" element={<CategoryLandingPage />} />
          <Route
            path="/shop"
            element={
              <GuestOrRetailRoute>
                <ShopPage />
              </GuestOrRetailRoute>
            }
          />
          <Route
            path="/search"
            element={
              <GuestOrRetailRoute>
                <ShopPage />
              </GuestOrRetailRoute>
            }
          />
          <Route
            path="/shop/wholesale"
            element={
              <ProtectedRoute allowedRoles={['WHOLESALE_CUSTOMER', 'ADMIN']}>
                <WholesaleShopPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wholesale/shop"
            element={
              <ProtectedRoute allowedRoles={['WHOLESALE_CUSTOMER', 'ADMIN']}>
                <WholesaleShopAllPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/shop/wholesale/:slug"
            element={
              <ProtectedRoute allowedRoles={['WHOLESALE_CUSTOMER', 'ADMIN']}>
                <WholesaleProductDetailsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wholesale/apply"
            element={
              <WholesaleApplicantRoute>
                <WholesaleApplyPage />
              </WholesaleApplicantRoute>
            }
          />
          <Route
            path="/wholesale/application"
            element={<Navigate to="/wholesale/apply" replace />}
          />
          <Route
            path="/wholesale/application-status"
            element={
              <WholesaleApplicantRoute>
                <WholesaleApplicationStatusPage />
              </WholesaleApplicantRoute>
            }
          />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/track-order" element={<TrackOrderPage />} />
          <Route path="/about" element={<AboutUsPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/shipping-policy" element={<ShippingPolicyPage />} />
          <Route path="/return-policy" element={<ReturnPolicyPage />} />
          <Route path="/exchange-policy" element={<ExchangePolicyPage />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/contact" element={<ContactSupportPage />} />
          <Route
            path="/returns"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER', 'WHOLESALE_CUSTOMER', 'ADMIN']}>
                <ReturnRequestsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER', 'WHOLESALE_CUSTOMER', 'ADMIN']}>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER', 'WHOLESALE_CUSTOMER', 'ADMIN']}>
                <CustomerOrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER', 'WHOLESALE_CUSTOMER', 'ADMIN']}>
                <CustomerOrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER', 'ADMIN']}>
                <CustomerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute allowedRoles={['CUSTOMER', 'WHOLESALE_CUSTOMER', 'ADMIN']}>
                <CustomerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/wholesale/dashboard"
            element={
              <ProtectedRoute allowedRoles={['WHOLESALE_CUSTOMER', 'ADMIN']}>
                <WholesaleDashboard />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* ── Authentication Pages (Standalone layout) ── */}
        <Route
          path="/login"
          element={
            <PublicAuthRoute>
              <LoginPage />
            </PublicAuthRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicAuthRoute>
              <RegisterPage />
            </PublicAuthRoute>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <PublicAuthRoute>
              <ForgotPasswordPage />
            </PublicAuthRoute>
          }
        />
        <Route
          path="/forgot-password/verify-otp"
          element={
            <PublicAuthRoute>
              <VerifyOtpPage />
            </PublicAuthRoute>
          }
        />
        <Route
          path="/forgot-password/reset-password"
          element={
            <PublicAuthRoute>
              <ResetPasswordPage />
            </PublicAuthRoute>
          }
        />
        <Route path="/unauthorized" element={<Navigate to="/" replace />} />

        {/* ── Protected Admin Routes ── */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardOverview />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="wholesale-customers" element={<WholesaleCustomersPage />} />
          <Route path="wholesale-applications" element={<WholesaleApplicationsPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="pre-orders" element={<AdminPreOrdersPage />} />
          <Route path="delivery" element={<AdminDeliveryPage />} />
          <Route
            path="business-finance"
            element={
              <SuperAdminRoute>
                <BusinessFinancePage />
              </SuperAdminRoute>
            }
          />
          <Route
            path="finance"
            element={
              <SuperAdminRoute>
                <AdminFinancePage />
              </SuperAdminRoute>
            }
          />
          <Route path="coupons" element={<AdminCouponsPage />} />
          <Route path="website-content" element={<AdminWebsiteContentPage />} />
          <Route path="banners" element={<AdminBannersPage />} />
          <Route path="admins" element={<AdminManagementPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="engagement" element={<AdminEngagementPage />} />
          <Route path="support-chat" element={<AdminSupportChatPage />} />
          <Route path="audit-logs" element={<AdminAuditLogsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>

        {/* ── 404 Not Found Page ── */}
        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
