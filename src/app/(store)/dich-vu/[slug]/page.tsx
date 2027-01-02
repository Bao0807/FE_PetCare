import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BRAND_NAME, routeHelpers } from '@common/constants';
import { formatCurrency } from '@common/utils';
import ServiceDetailPage from '@features/catalog/ServiceDetailPage';
import { buildPageMetadata } from '@lib/seo';
import { getServerProducts, getServerServiceBySlug } from '@lib/server-api';
import { PageFallback } from '../../../PageFallback';

export const revalidate = 300;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data: service, notFound: missing } = await getServerServiceBySlug(slug);

  if (!service && !missing) return {};
  if (!service) {
    return {
      title: 'Không tìm thấy dịch vụ',
      robots: { index: false, follow: true },
    };
  }

  return buildPageMetadata({
    title: service.name,
    description: `${service.shortDescription} Giá ${formatCurrency(service.price)} · Đặt lịch khung giờ thực tế và check-in QR tại ${BRAND_NAME}.`,
    canonicalPath: routeHelpers.serviceDetail(service.slug),
    image: service.imageObjectKey || service.imageUrl,
    imageAlt: service.name,
  });
}

export default async function ServiceDetailRoute({ params }: Props) {
  const { slug } = await params;
  const [{ data: service, notFound: isNotFound }, relatedProducts] = await Promise.all([
    getServerServiceBySlug(slug),
    getServerProducts({ page: 1, pageSize: 4 }),
  ]);

  if (isNotFound) {
    notFound();
  }

  return (
    <Suspense fallback={<PageFallback />}>
      <ServiceDetailPage
        initialSlug={slug}
        initialService={service}
        initialRelatedProducts={relatedProducts}
      />
    </Suspense>
  );
}
