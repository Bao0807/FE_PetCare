import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button, Card, Container, Input, SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import { authService } from '@services/auth.service';
import { useAuthStore } from '@stores/auth.store';

const loginSchema = z.object({
  email: z.string().email('Email không đúng định dạng'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const from = (location.state as { from?: string } | null)?.from;
  const setAuth = useAuthStore((s) => s.setAuth);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'minhanh@petcare.vn', password: 'password123' },
  });

  const onSubmit = async (values: LoginForm) => {
    try {
      const res = await authService.login(values);
      queryClient.removeQueries({ queryKey: ['my-orders'] });
      queryClient.removeQueries({ queryKey: ['affiliate-summary'] });
      setAuth(res.user, res.accessToken);
      toast.success(`Chào mừng ${res.user.fullName} quay trở lại!`);
      const redirectTo = from && from !== ROUTES.LOGIN && from !== ROUTES.REGISTER ? from : ROUTES.ACCOUNT_ORDERS;
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    }
  };

  return (
    <>
      <SeoHead title="Đăng nhập" description="Đăng nhập tài khoản PetCare." noIndex />
      <Container className="py-12">
        <Card className="mx-auto max-w-md space-y-6">
          <div className="text-center space-y-1">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">Đăng nhập PetCare</h1>
            <p className="text-sm text-ink-muted">Theo dõi lịch hẹn Spa, mã QR check-in và hoa hồng Affiliate.</p>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input label="Email" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} />
            <Input label="Mật khẩu" type="password" autoComplete="current-password" {...register('password')} error={errors.password?.message} />
            <Button type="submit" variant="primary" fullWidth isLoading={isSubmitting}>
              Đăng nhập
            </Button>
          </form>
          <p className="text-center text-sm text-ink-muted">
            Chưa có tài khoản?{' '}
            <Link to={ROUTES.REGISTER} state={{ from }} className="font-semibold text-primary hover:underline">
              Đăng ký ngay
            </Link>
          </p>
        </Card>
      </Container>
    </>
  );
}
