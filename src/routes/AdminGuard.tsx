import { Navigate, Outlet, useLocation } from 'react-router-dom';

/**
 * Route guard separating the Customer Storefront from the Admin Portal.
 * Currently checks local preview session state; designed to swap directly
 * to Supabase Auth session verification in the backend integration phase.
 */
export function AdminGuard() {
  const location = useLocation();
  const hasSession = sessionStorage.getItem('tsf_admin_session') === 'active';

  if (!hasSession) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
