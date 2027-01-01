'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { PawPrint } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from '@lib/router-compat';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button, Card, Container, Input, SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import { canAccessAdminDashboard, getSafeRedirectPath, isInternalRole } from '@common/utils';
import { USE_MOCK } from '@lib/apiClient';
import { authService } from '@services/auth.service';
import { useAuthStore } from '@stores/auth.store';

const loginSchema = z.object({
  email: z.string().trim().email('Email không đúng định dạng'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const redirectParam = searchParams.get('redirect');
  const safeRedirect = getSafeRedirectPath(redirectParam, ROUTES.ACCOUNT);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const emailValue = watch('email');
  const passwordValue = watch('password');
  const isFormFilled = Boolean(emailValue?.trim() && passwordValue?.length >= 1);

  const handleFillDemo = () => {
    setValue('email', 'minhanh@petcare.vn', { shouldValidate: true });
    setValue('password', 'password123', { shouldValidate: true });
  };

  const onSubmit = async (values: LoginForm) => {
    try {
      const res = await authService.login(values);
      setAuth(res.user, res.accessToken);
      toast.success(`Chào mừng ${res.user.fullName} quay trở lại!`);

      let destination = safeRedirect;
      if (isInternalRole(res.user.role)) {
        const customerOnlyPrefixes = [
          ROUTES.CART,
          ROUTES.CHECKOUT,
          ROUTES.BOOKING,
          ROUTES.ACCOUNT_NOTIFICATIONS,
          ROUTES.ACCOUNT_MESSAGES,
          ROUTES.ACCOUNT_PETS,
          ROUTES.ACCOUNT_ORDERS,
          ROUTES.ACCOUNT_BOOKINGS,
          ROUTES.AFFILIATE,
        ];
        const isCustomerPath = customerOnlyPrefixes.some(
          (prefix) => destination === prefix || destination.startsWith(`${prefix}?`)
        );
        if (isCustomerPath) {
          destination =
            res.user.role === 'ANALYTICS_VIEWER' && canAccessAdminDashboard(res.user.role)
              ? ROUTES.ADMIN_DASHBOARD
              : ROUTES.ACCOUNT;
        }
      }

      navigate(destination, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    }
  };

  return (
    <>
      <SeoHead title="Đăng nhập" description="Đăng nhập tài khoản PetCare." noIndex />
      <Container className="py-12 sm:py-16">
        <Card className="mx-auto max-w-md space-y-6 p-6 sm:p-8">
          <div className="flex flex-col items-center text-center space-y-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-white">
              <PawPrint className="w-5 h-5" aria-hidden="true" />
            </span>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">Đăng nhập</h1>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              id="login-email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              {...register('email')}
              error={errors.email?.message}
            />
            <Input
              id="login-password"
              label="Mật khẩu"
              type="password"
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              {...register('password')}
              error={errors.password?.message}
            />

            <Button
              type="submit"
              variant="cta"
              size="lg"
              fullWidth
              isLoading={isSubmitting}
              className={
                isFormFilled
                  ? 'hover:shadow-md'
                  : 'bg-zinc-200 text-zinc-500 hover:bg-zinc-300/80 hover:shadow-none active:bg-zinc-300'
              }
            >
              Đăng nhập
            </Button>
          </form>

          {USE_MOCK && (
            <div className="text-center">
              <button
                type="button"
                onClick={handleFillDemo}
                className="text-xs font-medium text-ink-muted hover:text-primary transition-colors cursor-pointer"
              >
                Điền nhanh tài khoản mẫu (Demo)
              </button>
            </div>
          )}

          <p className="border-t border-surface-border pt-4 text-center text-sm text-ink-muted">
            Chưa có tài khoản?{' '}
            <Link
              to={
                redirectParam
                  ? `${ROUTES.REGISTER}?redirect=${encodeURIComponent(redirectParam)}`
                  : ROUTES.REGISTER
              }
              className="font-semibold text-primary hover:underline"
            >
              Đăng ký
            </Link>
          </p>
        </Card>
      </Container>
    </>
  );
}
