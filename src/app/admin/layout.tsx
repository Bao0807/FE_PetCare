import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DashboardGuard } from '@features/dashboard/components/DashboardGuard';
import { DashboardLayout } from '@features/dashboard/components/DashboardLayout';

export const metadata: Metadata = {
  title: 'Bảng điều khiển quản trị',
  robots: { index: false, follow: false },
};

export default function AdminSectionLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardGuard>
      <DashboardLayout>{children}</DashboardLayout>
    </DashboardGuard>
  );
}
