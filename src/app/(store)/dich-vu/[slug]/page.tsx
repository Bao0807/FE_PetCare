import { Suspense } from 'react';
import type { Metadata } from 'next';
import { BRAND_NAME, SITE_URL, routeHelpers } from '@common/constants';
import { formatCurrency, resolveAbsoluteImageUrl } from '@common/utils';
import ServiceDetailPage from '@features/catalog/ServiceDetailPage';
import { getServerProducts, getServerServiceBySlug } from '@lib/server-api';
import { PageFallback } from '../../../PageFallback';

export const revalidate = 300;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const service = await getServerServiceBySlug(slug);

  if (!service) {
    return {
      title: 'Không tìm thấy dịch vụ',
      robots: { index: false, follow: true },
    };
  }

  const ogImage = resolveAbsoluteImageUrl(service.imageObjectKey || service.imageUrl, SITE_URL);
  const description = `${service.shortDescription} Giá ${formatCurrency(service.price)} · Đặt lịch khung giờ thực tế và check-in QR tại ${BRAND_NAME}.`;
  const canonical = routeHelpers.serviceDetail(service.slug);

  return {
    title: service.name,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      url: `${SITE_URL}${canonical}`,
      title: `${service.name} | ${BRAND_NAME}`,
      description,
      images: [{ url: ogImage, alt: service.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${service.name} | ${BRAND_NAME}`,
      description,
      images: [ogImage],
    },
  };
}

export default async function ServiceDetailRoute({ params }: Props) {
  const { slug } = await params;
  const [service, relatedProducts] = await Promise.all([
    getServerServiceBySlug(slug),
    getServerProducts({ page: 1, pageSize: 4 }),
  ]);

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
