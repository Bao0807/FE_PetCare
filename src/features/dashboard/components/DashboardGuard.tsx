'use client';

import type { ReactNode } from 'react';
import { Container, Skeleton } from '@common/components';
import { Navigate, Outlet, useLocation } from '@lib/router-compat';
import { ROUTES } from '@common/constants';
import { useAuthStore } from '@stores/auth.store';

export function DashboardGuard({ children }: { children?: ReactNode }) {
  const location = useLocation();
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);

  if (!hasHydrated) {
    return (
      <Container className="py-12 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-80 w-full" />
      </Container>
    );
  }

  if (!user || !accessToken) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`${ROUTES.LOGIN}?redirect=${redirect}`} replace />;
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
