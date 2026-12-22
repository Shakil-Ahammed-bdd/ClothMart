// frontend/src/routes/index.jsx
// Central route configuration for ClothMart.
// Incorporates Role-Based Access Control (RBAC) via ProtectedRoute.

import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import PublicLayout from '../layouts/PublicLayout.jsx';
import AdminLayout from '../layouts/AdminLayout.jsx';

// Public & Storefront Pages
import RetailShopPage from '../features/retail/pages/RetailShopPage.jsx';
import RetailProductDetailsPage from '../features/retail/pages/RetailProductDetailsPage.jsx';
import CategoryLandingPage from '../features/retail/pages/CategoryLandingPage.jsx';
import ShopPage from '../features/retail/pages/ShopPage.jsx';
import WholesaleShopPage from '../features/wholesale/pages/WholesaleShopPage.jsx';
import WholesaleShopAllPage from '../features/wholesale/pages/WholesaleShopAllPage.jsx';
import WholesaleProductDetailsPage from '../features/wholesale/pages/WholesaleProductDetailsPage.jsx';
import WholesaleApplyPage from '../features/wholesale/pages/WholesaleApplyPage.jsx';
import WholesaleApplicationStatusPage from '../features/wholesale/pages/WholesaleApplicationStatusPage.jsx';
import CartPage from '../features/cart/pages/CartPage.jsx';
import CheckoutPage from '../features/checkout/pages/CheckoutPage.jsx';
import CustomerOrdersPage from '../features/customer/pages/CustomerOrdersPage.jsx';
import WishlistPage from '../features/customer/pages/WishlistPage.jsx';
import TrackOrderPage from '../features/customer/pages/TrackOrderPage.jsx';
import ReturnRequestsPage from '../features/customer/pages/ReturnRequestsPage.jsx';
import ContactSupportPage from '../pages/public/ContactSupportPage.jsx';
import {
  AboutUsPage,
  FaqPage,
  ShippingPolicyPage,
  ReturnPolicyPage,
  ExchangePolicyPage,
  RefundPolicyPage,
  TermsPage,
  PrivacyPage,
} from '../pages/public/InfoPolicyPages.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import RegisterPage from '../pages/auth/RegisterPage.jsx';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage.jsx';
import VerifyOtpPage from '../pages/auth/VerifyOtpPage.jsx';
import ResetPasswordPage from '../pages/auth/ResetPasswordPage.jsx';
import UnauthorizedPage from '../pages/public/UnauthorizedPage.jsx';

// Route Guards
import ProtectedRoute, {
  GuestOrRetailRoute,
  WholesaleApplicantRoute,
  PublicAuthRoute,
  SuperAdminRoute,
} from '../components/common/ProtectedRoute.jsx';

// Role Dashboards & Admin Pages
import CustomerDashboard from '../features/customer/pages/CustomerDashboard.jsx';
import WholesaleDashboard from '../features/wholesale/pages/WholesaleDashboard.jsx';
import DashboardOverview from '../features/admin/pages/DashboardOverview.jsx';
import WholesaleApplicationsPage from '../features/admin/pages/WholesaleApplicationsPage.jsx';
import ProductsPage from '../features/admin/pages/ProductsPage.jsx';
import CategoriesPage from '../features/admin/pages/CategoriesPage.jsx';
import InventoryPage from '../features/admin/pages/InventoryPage.jsx';
import CustomersPage from '../features/admin/pages/CustomersPage.jsx';
import WholesaleCustomersPage from '../features/admin/pages/WholesaleCustomersPage.jsx';
import OrdersPage from '../features/admin/pages/OrdersPage.jsx';
import AdminManagementPage from '../features/admin/pages/AdminManagementPage.jsx';
import AnalyticsPage from '../features/admin/pages/AnalyticsPage.jsx';
import AdminNotificationsPage from '../features/admin/pages/AdminNotificationsPage.jsx';
import AdminSettingsPage from '../features/admin/pages/AdminSettingsPage.jsx';
import AdminEngagementPage from '../features/admin/pages/AdminEngagementPage.jsx';
import AdminSupportChatPage from '../features/admin/pages/AdminSupportChatPage.jsx';
import AdminCouponsPage from '../features/admin/pages/AdminCouponsPage.jsx';
import AdminDeliveryPage from '../features/admin/pages/AdminDeliveryPage.jsx';
import AdminFinancePage from '../features/admin/pages/AdminFinancePage.jsx';
import BusinessFinancePage from '../features/admin/pages/BusinessFinancePage.jsx';
import AdminWebsiteContentPage from '../features/admin/pages/AdminWebsiteContentPage.jsx';
import AdminBannersPage from '../features/admin/pages/AdminBannersPage.jsx';
import AdminAuditLogsPage from '../features/admin/pages/AdminAuditLogsPage.jsx';

export default function AppRoutes() {
  return (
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
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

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
        <Route path="notifications" element={<AdminNotificationsPage />} />
        <Route path="engagement" element={<AdminEngagementPage />} />
        <Route path="support-chat" element={<AdminSupportChatPage />} />
        <Route path="audit-logs" element={<AdminAuditLogsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      {/* ── 404 Fallback ── */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
