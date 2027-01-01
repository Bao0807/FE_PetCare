import { Suspense } from 'react';
import type { Metadata } from 'next';
import RegisterPage from '@features/account/RegisterPage';
import { PageFallback } from '../../PageFallback';

export const metadata: Metadata = {
  title: 'Đăng ký tài khoản',
  robots: { index: false, follow: false },
};

export default function RegisterRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <RegisterPage />
    </Suspense>
  );
}
