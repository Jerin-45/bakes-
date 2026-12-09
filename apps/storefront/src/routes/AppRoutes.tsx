import { Route, Routes } from 'react-router-dom';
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
import { NotFoundPage } from '@/pages/NotFoundPage';
import { CustomerGuard } from './CustomerGuard';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<StorefrontLayout />}>
        {/* Public business information & authentication pages */}
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Protected shopping & ordering pages */}
        <Route element={<CustomerGuard />}>
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/shop" element={<MenuPage />} />
          <Route path="/boxes" element={<BoxesPage />} />
          <Route path="/product/:slug" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/:orderNumber" element={<OrderConfirmationPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
