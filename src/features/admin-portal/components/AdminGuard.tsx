import { useState } from 'react';
import { ArrowLeft, LogIn, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import { Button, Card, Container, SeoHead } from '@common/components';
import { buttonVariants } from '@common/components/ui/Button';
import { ROUTES } from '@common/constants';
import { USE_MOCK } from '@lib/apiClient';
import { authService } from '@services/auth.service';
import { useAuthStore } from '@stores/auth.store';

export function AdminGuard() {
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const location = useLocation();
  const [signingIn, setSigningIn] = useState(false);

  if (user?.role === 'ADMIN') {
    return <Outlet />;
  }

  if (user?.role === 'ANALYTICS_VIEWER') {
    return /^\/admin\/?$/.test(location.pathname)
      ? <Outlet />
      : <Navigate to={ROUTES.ADMIN_DASHBOARD} replace />;
  }

  const handleQuickDemoAdmin = async () => {
    setSigningIn(true);
    try {
      const res = await authService.login({
        email: 'admin@petcare.vn',
        password: 'password123',
      });
      setAuth(res.user, res.accessToken);
      toast.success('Đã vào nhanh bằng tài khoản Quản trị viên demo!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể đăng nhập tài khoản Quản trị.');
    } finally {
      setSigningIn(false);
    }
  };

  const loginUrl = `${ROUTES.LOGIN}?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`;

  return (
    <div className="min-h-screen bg-surface-subtle flex items-center justify-center p-4">
      <SeoHead
        title="Xác thực quyền Quản trị viên"
        description="Khu vực quản trị nội bộ dành cho Quản trị viên PetCare."
        noIndex
      />
      <Container className="max-w-md">
        <Card className="space-y-5 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-ink text-white">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Khu vực Quản trị Hệ thống
            </h1>
            <p className="text-sm text-ink-muted leading-relaxed">
              {user
                ? `Tài khoản hiện tại (${user.email} · quyền ${user.role}) không có quyền truy cập khu vực Quản trị viên.`
                : 'Đăng nhập bằng tài khoản được cấp quyền xem dashboard hoặc quản trị hệ thống.'}
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            {USE_MOCK && (
              <Button
                variant="cta"
                size="lg"
                fullWidth
                onClick={handleQuickDemoAdmin}
                isLoading={signingIn}
              >
                <ShieldCheck className="w-4 h-4" /> Vào nhanh Admin demo (1 click)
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
              <LogIn className="w-4 h-4" /> Đăng nhập tài khoản Quản trị
            </Link>
            <Link
              to={ROUTES.HOME}
              className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-full px-4 py-1.5 font-heading text-xs sm:text-sm font-semibold text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Quay lại cửa hàng PetCare
            </Link>
          </div>

          {USE_MOCK && (
            <p className="border-t border-surface-border pt-3 text-xs text-ink-muted">
              Chế độ Mock Demo đang bật · Khi ghép Backend thật (<code className="font-mono">VITE_USE_MOCK=false</code>), hệ thống sẽ khóa chặt bắt buộc xác thực JWT quyền <strong className="text-ink">ADMIN</strong>.
            </p>
          )}
        </Card>
      </Container>
    </div>
  );
}
