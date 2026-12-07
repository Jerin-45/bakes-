import { Route, Routes } from 'react-router-dom';
import { AdminLayout } from '@/layouts/AdminLayout';
import { StorefrontLayout } from '@/layouts/StorefrontLayout';
import { AboutPage } from '@/pages/storefront/AboutPage';
import { BoxesPage } from '@/pages/storefront/BoxesPage';
import { CartPage } from '@/pages/storefront/CartPage';
import { ContactPage } from '@/pages/storefront/ContactPage';
import { HomePage } from '@/pages/storefront/HomePage';
import { MenuPage } from '@/pages/storefront/MenuPage';
import { OrdersPage } from '@/pages/storefront/OrdersPage';
import { ProductDetailPage } from '@/pages/storefront/ProductDetailPage';
import { ProfilePage } from '@/pages/storefront/ProfilePage';
import { AdminCustomersPage } from '@/pages/admin/AdminCustomersPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage';
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage';
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { AdminGuard } from './AdminGuard';

export function AppRoutes() {
  return (
    <Routes>
      {/* Portal 1: Customer Shopping Website */}
      <Route element={<StorefrontLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/menu" element={<MenuPage />} />
        <Route path="/shop" element={<MenuPage />} />
        <Route path="/boxes" element={<BoxesPage />} />
        <Route path="/product/:slug" element={<ProductDetailPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/profile" element={<ProfilePage />} />
      </Route>

      {/* Portal 2: Secure Admin Management Dashboard */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route element={<AdminGuard />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="products" element={<AdminProductsPage />} />
          <Route path="orders" element={<AdminOrdersPage />} />
          <Route path="customers" element={<AdminCustomersPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
