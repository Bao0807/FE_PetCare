import type { Metadata } from 'next';
import { BRAND_NAME, ROUTES } from '@common/constants';
import StoreLocatorPage from '@features/branches/StoreLocatorPage';
import { getServerBranches } from '@lib/server-api';

export const revalidate = 600;

export const metadata: Metadata = {
  title: 'Hệ thống Chi nhánh Spa & Phòng khám Thú y gần bạn',
  description: `Tìm chi nhánh ${BRAND_NAME} gần nhất tại TP.HCM và Hà Nội: xem bản đồ, khoảng cách thực tế, giờ mở cửa và đặt lịch Spa hoặc khám thú y ngay.`,
  alternates: { canonical: ROUTES.BRANCHES },
};

export default async function BranchesRoute() {
  const branches = await getServerBranches();
  return <StoreLocatorPage initialBranches={branches} />;
}
