import type { Metadata } from 'next';
import { StorefrontShell } from './StorefrontShell';
import NotFoundPage from '@features/not-found/NotFoundPage';

export const metadata: Metadata = {
  title: 'Không tìm thấy trang',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <StorefrontShell>
      <NotFoundPage />
    </StorefrontShell>
  );
}
