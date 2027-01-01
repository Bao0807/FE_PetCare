'use client';

import type { ReactNode } from 'react';
import { BarChart3, QrCode, ShieldAlert, User } from 'lucide-react';
import { Link, Navigate, useLocation } from '@lib/router-compat';
import { Card, Container, SeoHead, Skeleton } from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import {
  canAccessAdminDashboard,
  canAccessStaffCheckin,
  getInternalRoleLabel,
  isInternalRole,
} from '@common/utils';
import { useAuthStore } from '@stores/auth.store';

interface RequireCustomerAuthProps {
  children: ReactNode;
}

export function RequireCustomerAuth({ children }: RequireCustomerAuthProps) {
  const location = useLocation();
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);

  if (!hasHydrated) {
    return (
      <Container className="py-10 space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-64 w-full" />
      </Container>
    );
  }

  if (!accessToken || !user) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`${ROUTES.LOGIN}?redirect=${redirect}`} replace />;
  }

  if (isInternalRole(user.role)) {
    const roleLabel = getInternalRoleLabel(user.role);
    return (
      <Container className="py-12">
        <SeoHead
          title="Chức năng dành riêng cho Khách hàng — PetCare"
          description="Tài khoản nội bộ không sử dụng giỏ hàng và thanh toán."
          noIndex
        />
        <Card className="mx-auto max-w-md space-y-5 py-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-white">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Không khả dụng cho tài khoản {roleLabel}
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              Tài khoản <strong>{roleLabel}</strong> chỉ xem danh mục cửa hàng và thao tác nghiệp vụ nội bộ, không sử dụng giỏ hàng hoặc đặt mua.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-1">
            {canAccessStaffCheckin(user.role) && (
              <Link
                to={ROUTES.STAFF_CHECKIN}
                className={buttonVariants({ variant: 'cta', size: 'lg', fullWidth: true })}
              >
                <QrCode className="w-4 h-4" /> Mở Cổng Check-in QR
              </Link>
            )}
            {canAccessAdminDashboard(user.role) && (
              <Link
                to={ROUTES.ADMIN_DASHBOARD}
                className={buttonVariants({ variant: 'primary', size: 'lg', fullWidth: true })}
              >
                <BarChart3 className="w-4 h-4" /> Mở Bảng điều khiển Admin
              </Link>
            )}
            <Link
              to={ROUTES.ACCOUNT}
              className={buttonVariants({ variant: 'secondary', size: 'lg', fullWidth: true })}
            >
              <User className="w-4 h-4" /> Về trang Hồ sơ tài khoản
            </Link>
          </div>
        </Card>
      </Container>
    );
  }

  return <>{children}</>;
}
