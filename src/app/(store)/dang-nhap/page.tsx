import { Suspense } from 'react';
import type { Metadata } from 'next';
import LoginPage from '@features/account/LoginPage';
import { PageFallback } from '../../PageFallback';

export const metadata: Metadata = {
  title: 'Đăng nhập',
  robots: { index: false, follow: false },
};

export default function LoginRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <LoginPage />
    </Suspense>
  );
}
