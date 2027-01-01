'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { PawPrint } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from '@lib/router-compat';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button, Card, Container, Input, SeoHead } from '@common/components';
import { ROUTES } from '@common/constants';
import { getSafeRedirectPath } from '@common/utils';
import { authService } from '@services/auth.service';
import { useAuthStore } from '@stores/auth.store';

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Vui lòng nhập họ và tên'),
    email: z.string().trim().email('Email không đúng định dạng'),
    phone: z
      .string()
      .trim()
      .refine((val) => /^0\d{8,10}$/.test(val.replace(/[\s.-]/g, '')), {
        message: 'Số điện thoại Việt Nam không hợp lệ (VD: 0909123456)',
      }),
    password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(6, 'Vui lòng nhập lại mật khẩu'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu xác nhận chưa trùng khớp',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const redirectParam = searchParams.get('redirect');
  const safeRedirect = getSafeRedirectPath(redirectParam, ROUTES.ACCOUNT);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const [fullName, email, phone, password, confirmPassword] = watch([
    'fullName',
    'email',
    'phone',
    'password',
    'confirmPassword',
  ]);
  const isFormFilled = Boolean(
    fullName?.trim() &&
    email?.trim() &&
    phone?.trim() &&
    password?.length >= 1 &&
    confirmPassword?.length >= 1
  );

  const onSubmit = async (values: RegisterForm) => {
    try {
      const res = await authService.register({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
      });
      setAuth(res.user, res.accessToken);
      toast.success('Đăng ký tài khoản thành công!');
      navigate(safeRedirect, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Đăng ký thất bại');
    }
  };

  return (
    <>
      <SeoHead title="Đăng ký tài khoản" description="Tạo tài khoản PetCare." noIndex />
      <Container className="py-12 sm:py-16">
        <Card className="mx-auto max-w-md space-y-6 p-6 sm:p-8">
          <div className="flex flex-col items-center text-center space-y-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink text-white">
              <PawPrint className="w-5 h-5" aria-hidden="true" />
            </span>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-ink">
              Tạo tài khoản
            </h1>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              id="register-fullname"
              label="Họ và tên"
              autoComplete="name"
              placeholder="Nguyễn Minh Anh"
              {...register('fullName')}
              error={errors.fullName?.message}
            />
            <Input
              id="register-email"
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              {...register('email')}
              error={errors.email?.message}
            />
            <Input
              id="register-phone"
              label="Số điện thoại"
              autoComplete="tel"
              placeholder="0909 123 456"
              {...register('phone')}
              error={errors.phone?.message}
            />
            <Input
              id="register-password"
              label="Mật khẩu"
              type="password"
              autoComplete="new-password"
              placeholder="Tối thiểu 6 ký tự"
              {...register('password')}
              error={errors.password?.message}
            />
            <Input
              id="register-confirm-password"
              label="Xác nhận mật khẩu"
              type="password"
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              {...register('confirmPassword')}
              error={errors.confirmPassword?.message}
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
              Đăng ký
            </Button>
          </form>

          <p className="border-t border-surface-border pt-4 text-center text-sm text-ink-muted">
            Đã có tài khoản?{' '}
            <Link
              to={
                redirectParam
                  ? `${ROUTES.LOGIN}?redirect=${encodeURIComponent(redirectParam)}`
                  : ROUTES.LOGIN
              }
              className="font-semibold text-primary hover:underline"
            >
              Đăng nhập
            </Link>
          </p>
        </Card>
      </Container>
    </>
  );
}
