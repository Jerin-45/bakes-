import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Container, Skeleton } from '@shared/components/ui';
import { useAuth } from '@shared/context/AuthContext';

/**
 * Protects customer shopping & ordering pages (/menu, /shop, /boxes, /product/:slug,
 * /cart, /orders, /profile). Redirects unauthenticated visitors to /login while
 * preserving the originally requested path + query string.
 */
export function CustomerGuard() {
  const location = useLocation();
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <Container size="default" className="py-16">
        <div className="space-y-4">
          <Skeleton className="h-8 w-56 rounded-xl" />
          <Skeleton className="h-4 w-80 rounded-lg" />
          <div className="grid gap-6 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-64 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </div>
        </div>
      </Container>
    );
  }

  if (!user) {
    const requestedPath = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from: requestedPath }} />;
  }

  return <Outlet />;
}
