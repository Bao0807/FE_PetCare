import { Suspense } from 'react';
import type { Metadata } from 'next';
import { BRAND_NAME, ROUTES } from '@common/constants';
import ServiceListPage from '@features/catalog/ServiceListPage';
import { buildPageMetadata } from '@lib/seo';
import { getServerBranches, getServerServices } from '@lib/server-api';
import { PageFallback } from '../../PageFallback';

export const revalidate = 300;

export const metadata: Metadata = buildPageMetadata({
  title: 'Dịch vụ Spa, Cắt tỉa lông & Khám Thú y Chó Mèo',
  description: `Đặt lịch Spa tắm gội, cắt tỉa lông thẩm mỹ, khám thú y tổng quát, tiêm phòng và khách sạn thú cưng theo khung giờ thực tế tại ${BRAND_NAME}.`,
  canonicalPath: ROUTES.SERVICES,
  image: '/images/banner-spa-hero.webp',
});

export default async function ServicesRoute() {
  const [services, branches] = await Promise.all([
    getServerServices(),
    getServerBranches(),
  ]);

  return (
    <Suspense fallback={<PageFallback />}>
      <ServiceListPage initialServices={services} initialBranches={branches} />
    </Suspense>
  );
}
