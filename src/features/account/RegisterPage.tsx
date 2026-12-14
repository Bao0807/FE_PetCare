import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button, Card, Container, Input, SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import { authService } from '@services/auth.service';
import { useAuthStore } from '@stores/auth.store';

const registerSchema = z.object({
  fullName: z.string().min(2, 'Vui lòng nhập họ và tên'),
  email: z.string().email('Email không đúng định dạng'),
  phone: z.string().min(9, 'Số điện thoại không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: RegisterForm) => {
    try {
      const res = await authService.register(values);
      setAuth(res.user, res.accessToken);
      toast.success('Đăng ký thành công! Bạn đã được cấp mã giới thiệu Affiliate.');
      navigate(ROUTES.ACCOUNT_ORDERS);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Đăng ký thất bại');
    }
  };

  return (
    <>
      <SeoHead title="Đăng ký tài khoản" description="Tạo tài khoản PetCare." noIndex />
      <Container className="py-12">
        <Card className="mx-auto max-w-md space-y-6">
          <div className="text-center space-y-1">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-ink">Tạo tài khoản PetCare</h1>
            <p className="text-sm text-ink-muted">Nhận ngay mã giảm giá NEWPET30K và link giới thiệu Affiliate.</p>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input label="Họ và tên" {...register('fullName')} error={errors.fullName?.message} />
            <Input label="Email" type="email" {...register('email')} error={errors.email?.message} />
            <Input label="Số điện thoại" {...register('phone')} error={errors.phone?.message} />
            <Input label="Mật khẩu" type="password" {...register('password')} error={errors.password?.message} />
            <Button type="submit" variant="primary" fullWidth isLoading={isSubmitting}>
              Đăng ký tài khoản
            </Button>
          </form>
          <p className="text-center text-sm text-ink-muted">
            Đã có tài khoản?{' '}
            <Link to={ROUTES.LOGIN} className="font-semibold text-primary hover:underline">
              Đăng nhập
            </Link>
          </p>
        </Card>
      </Container>
    </>
  );
}
