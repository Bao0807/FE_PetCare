'use client';

import { useState, type ReactNode } from 'react';
import { ArrowLeft, LogIn, QrCode, ShieldAlert } from 'lucide-react';
import { Link, Outlet, useLocation } from '@lib/router-compat';
import { toast } from 'sonner';
import { Button, Card, Container, SeoHead, Skeleton } from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import { USE_MOCK } from '@lib/apiClient';
import { authService } from '@services/auth.service';
import { useAuthStore } from '@stores/auth.store';

export function StaffGuard({ children }: { children?: ReactNode }) {
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const location = useLocation();
  const [signingIn, setSigningIn] = useState(false);
  const isInbox = location.pathname === ROUTES.STAFF_MESSAGES;
  const isOrders = location.pathname === ROUTES.STAFF_ORDERS;
  const title = isInbox
    ? 'Chat hỗ trợ & Chăm sóc khách hàng'
    : isOrders
      ? 'Quản lý đơn tại quầy'
      : 'Cổng Check-in QR Nội bộ';
  const feature = isInbox
    ? 'mở chat hỗ trợ & chăm sóc khách hàng'
    : isOrders
      ? 'quản lý đơn tại quầy'
      : 'xác thực vé QR khách hàng';

  if (!hasHydrated) {
    return (
      <Container className="py-12">
        <Skeleton className="mx-auto h-64 max-w-md" />
      </Container>
    );
  }

  if (user?.role === 'STAFF' || user?.role === 'ADMIN') {
    return children ? <>{children}</> : <Outlet />;
  }

  const handleQuickDemoStaff = async () => {
    setSigningIn(true);
    try {
      const res = await authService.login({
        email: 'staff@petcare.vn',
        password: 'password123',
      });
      setAuth(res.user, res.accessToken);
      toast.success('Đã vào nhanh bằng tài khoản Nhân viên quầy demo!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể đăng nhập tài khoản nhân viên.');
    } finally {
      setSigningIn(false);
    }
  };

  const loginUrl = `${ROUTES.LOGIN}?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`;

  return (
    <Container className="py-12">
      <SeoHead
        title={title + ' — PetCare'}
        description="Khu vực dành cho nhân viên và quản trị viên PetCare."
        noIndex
      />
      <Card className="mx-auto max-w-md space-y-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-white">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
            {title}
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            {user
              ? `Tài khoản hiện tại (${user.email} · quyền ${user.role}) không có quyền ${feature}.`
              : `Đăng nhập bằng tài khoản Nhân viên hoặc Admin để ${feature}.`}
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          {USE_MOCK && (
            <Button
              variant="cta"
              size="lg"
              fullWidth
              onClick={handleQuickDemoStaff}
              isLoading={signingIn}
            >
              <QrCode className="w-4 h-4" /> Vào nhanh Nhân viên demo (1 click)
            </Button>
          )}
          <Link
            to={loginUrl}
            className={buttonVariants({
              variant: USE_MOCK ? 'secondary' : 'primary',
              size: 'lg',
              fullWidth: true,
            })}
          >
            <LogIn className="w-4 h-4" /> Đăng nhập tài khoản Nhân viên
          </Link>
          <Link
            to={ROUTES.HOME}
            className={buttonVariants({
              variant: 'ghost',
              size: 'sm',
              fullWidth: true,
            })}
          >
            <ArrowLeft className="w-4 h-4" /> Quay lại cửa hàng PetCare
          </Link>
        </div>
      </Card>
    </Container>
  );
}
