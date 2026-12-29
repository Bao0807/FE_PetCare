import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '@common/constants';
import { useAuthStore } from '@stores/auth.store';

export function DashboardGuard({ children }: { children?: ReactNode }) {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  if (!user || !accessToken) {
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  if (user.role !== 'ADMIN' && user.role !== 'ANALYTICS_VIEWER') {
    const fallback = user.role === 'STAFF' ? ROUTES.STAFF_CHECKIN : ROUTES.HOME;
    return <Navigate to={fallback} replace />;
  }

  const normalizedPath = location.pathname.replace(/\/+$/, '') || '/';
  if (user.role === 'ANALYTICS_VIEWER' && normalizedPath !== ROUTES.ADMIN_DASHBOARD) {
    return <Navigate to={ROUTES.ADMIN_DASHBOARD} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
