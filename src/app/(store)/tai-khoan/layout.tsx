import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AccountLayout } from '@features/account/components/AccountLayout';

export const metadata: Metadata = {
  title: 'Tài khoản của tôi',
  robots: { index: false, follow: false },
};

export default function AccountSectionLayout({ children }: { children: ReactNode }) {
  return <AccountLayout>{children}</AccountLayout>;
}
