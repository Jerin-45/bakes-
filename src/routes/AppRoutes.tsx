import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '@/layouts/AdminLayout';
import { StorefrontLayout } from '@/layouts/StorefrontLayout';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { AboutPage } from '@/pages/storefront/AboutPage';
import { BoxesPage } from '@/pages/storefront/BoxesPage';
import { CartPage } from '@/pages/storefront/CartPage';
import { CheckoutPage } from '@/pages/storefront/CheckoutPage';
import { ContactPage } from '@/pages/storefront/ContactPage';
import { HomePage } from '@/pages/storefront/HomePage';
import { MenuPage } from '@/pages/storefront/MenuPage';
import { OrderConfirmationPage } from '@/pages/storefront/OrderConfirmationPage';
import { OrdersPage } from '@/pages/storefront/OrdersPage';
import { ProductDetailPage } from '@/pages/storefront/ProductDetailPage';
import { ProfilePage } from '@/pages/storefront/ProfilePage';
import { AdminCustomersPage } from '@/pages/admin/AdminCustomersPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminExpensesPage } from '@/pages/admin/AdminExpensesPage';
import { AdminInventoryPage } from '@/pages/admin/AdminInventoryPage';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminOffersPage } from '@/pages/admin/AdminOffersPage';
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage';
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage';
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AdminGuard } from './AdminGuard';
import { CustomerGuard } from './CustomerGuard';

export function AppRoutes() {
  return (
    <Routes>
      {/* Customer Storefront & Universal Auth */}
      <Route element={<StorefrontLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/products" element={<MenuPage />} />
        <Route path="/menu" element={<MenuPage />} />
        <Route path="/shop" element={<MenuPage />} />
        <Route path="/boxes" element={<BoxesPage />} />
        <Route path="/product/:slug" element={<ProductDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Authenticated Customer Routes (Login Required) */}
        <Route element={<CustomerGuard />}>
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:orderNumber" element={<OrderConfirmationPage />} />
          <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      {/* Admin Portal (Admin Only) */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin-dashboard" element={<Navigate to="/admin" replace />} />
      <Route element={<AdminGuard />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="offers" element={<AdminOffersPage />} />
          <Route path="inventory" element={<AdminInventoryPage />} />
          <Route path="expenses" element={<AdminExpensesPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
