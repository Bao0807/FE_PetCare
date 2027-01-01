import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { StaffGuard } from '@features/staff-checkin/StaffGuard';

export const metadata: Metadata = {
  title: 'Khu vực vận hành nhân viên',
  robots: { index: false, follow: false },
};

export default function StaffSectionLayout({ children }: { children: ReactNode }) {
  return <StaffGuard>{children}</StaffGuard>;
}
