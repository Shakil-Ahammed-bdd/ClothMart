// frontend/src/routes/index.jsx
// Central route configuration for ClothMart.
// Incorporates Role-Based Access Control (RBAC) via ProtectedRoute.

import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import PublicLayout from '../layouts/PublicLayout.jsx';
import AdminLayout from '../layouts/AdminLayout.jsx';

// Public & Storefront Pages
import RetailShopPage from '../features/retail/pages/RetailShopPage.jsx';
import WholesaleShopPage from '../features/wholesale/pages/WholesaleShopPage.jsx';
import WholesaleProductDetailsPage from '../features/wholesale/pages/WholesaleProductDetailsPage.jsx';
import WholesaleApplyPage from '../features/wholesale/pages/WholesaleApplyPage.jsx';
import WholesaleApplicationStatusPage from '../features/wholesale/pages/WholesaleApplicationStatusPage.jsx';
import CartPage from '../features/cart/pages/CartPage.jsx';
import CheckoutPage from '../features/checkout/pages/CheckoutPage.jsx';
import CustomerOrdersPage from '../features/customer/pages/CustomerOrdersPage.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import RegisterPage from '../pages/auth/RegisterPage.jsx';
import UnauthorizedPage from '../pages/public/UnauthorizedPage.jsx';

// Route Guards
import ProtectedRoute, {
  GuestOrRetailRoute,
  WholesaleApplicantRoute,
  PublicAuthRoute,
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
          path="/shop/wholesale"
          element={
            <ProtectedRoute allowedRoles={['WHOLESALE_CUSTOMER', 'ADMIN']}>
              <WholesaleShopPage />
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
        <Route path="admins" element={<AdminManagementPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="notifications" element={<AdminNotificationsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      {/* ── 404 Fallback ── */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
