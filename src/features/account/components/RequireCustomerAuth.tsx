import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROUTES } from '@common/constants';
import { useAuthStore } from '@stores/auth.store';

interface RequireCustomerAuthProps {
  children: ReactNode;
}

export function RequireCustomerAuth({ children }: RequireCustomerAuthProps) {
  const location = useLocation();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);

  if (!accessToken || !user) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`${ROUTES.LOGIN}?redirect=${redirect}`} replace />;
  }

  return <>{children}</>;
}
