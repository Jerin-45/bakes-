import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

/**
 * Route guard protecting /admin/* routes.
 * Verifies both an authenticated Firebase session AND an active 'admin' document
 * in Cloud Firestore at admins/{uid} (role === 'admin' && active === true).
 */
export function AdminGuard() {
  useDocumentTitle('Admin Portal', { noIndex: true });
  const location = useLocation();
  const { user, role, isAdmin, isLoading } = useAuth();

  if (isLoading || (user && role === null)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory p-6">
        <div className="w-full max-w-sm space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!isAdmin) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
