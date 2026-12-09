import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from '@/layouts/AdminLayout';
import { AdminCustomersPage } from '@/pages/AdminCustomersPage';
import { AdminDashboardPage } from '@/pages/AdminDashboardPage';
import { AdminExpensesPage } from '@/pages/AdminExpensesPage';
import { AdminInventoryPage } from '@/pages/AdminInventoryPage';
import { AdminLoginPage } from '@/pages/AdminLoginPage';
import { AdminOffersPage } from '@/pages/AdminOffersPage';
import { AdminOrdersPage } from '@/pages/AdminOrdersPage';
import { AdminProductsPage } from '@/pages/AdminProductsPage';
import { AdminReportsPage } from '@/pages/AdminReportsPage';
import { AdminSettingsPage } from '@/pages/AdminSettingsPage';
import { AdminGuard } from './AdminGuard';

export function AppRoutes() {
  return (
    <Routes>
      {/* Root URL displays the Administrator Login Portal */}
      <Route path="/" element={<AdminLoginPage />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route path="/admin/login" element={<Navigate to="/" replace />} />

      {/* Protected Admin Routes */}
      <Route element={<AdminGuard />}>
        <Route element={<AdminLayout />}>
          <Route path="/dashboard" element={<AdminDashboardPage />} />
          <Route path="/products" element={<AdminProductsPage />} />
          <Route path="/orders" element={<AdminOrdersPage />} />
          <Route path="/offers" element={<AdminOffersPage />} />
          <Route path="/customers" element={<AdminCustomersPage />} />
          <Route path="/inventory" element={<AdminInventoryPage />} />
          <Route path="/expenses" element={<AdminExpensesPage />} />
          <Route path="/reports" element={<AdminReportsPage />} />
          <Route path="/settings" element={<AdminSettingsPage />} />

          {/* Clean redirect aliases */}
          <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
          <Route path="/admin/dashboard" element={<Navigate to="/dashboard" replace />} />
          <Route path="/admin-dashboard" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
