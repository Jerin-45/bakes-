import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';
import { useDocumentTitle } from '@shared/hooks/useDocumentTitle';

/**
 * Route guard protecting /admin/* routes.
 * Verifies both an authenticated Firebase session AND an active 'admin' document
 * in Cloud Firestore at admins/{uid} (role === 'admin' && active === true).
 */
export function AdminGuard() {
  useDocumentTitle('Admin Portal', { noIndex: true });
  const location = useLocation();
  const { user, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory p-6">
        <div className="w-full max-w-sm space-y-3">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}
