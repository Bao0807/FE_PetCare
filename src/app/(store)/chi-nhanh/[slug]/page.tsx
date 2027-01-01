import type { Metadata } from 'next';
import { BRAND_NAME, SITE_URL, routeHelpers } from '@common/constants';
import { resolveAbsoluteImageUrl } from '@common/utils';
import BranchDetailPage from '@features/branches/BranchDetailPage';
import { getServerBranchBySlug, getServerServices } from '@lib/server-api';

export const revalidate = 600;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const branch = await getServerBranchBySlug(slug);

  if (!branch) {
    return {
      title: 'Không tìm thấy chi nhánh',
      robots: { index: false, follow: true },
    };
  }

  const ogImage = resolveAbsoluteImageUrl(branch.imageUrl, SITE_URL);
  const title = `${branch.name} — Spa & Phòng khám Thú y ${branch.district}`;
  const description = `Đặt lịch Spa, tiêm phòng và mua phụ kiện thú cưng tại ${BRAND_NAME} — ${branch.name} (${branch.address}). Mở cửa ${branch.openHours}.`;
  const canonical = routeHelpers.branchDetail(branch.slug);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      url: `${SITE_URL}${canonical}`,
      title: `${title} | ${BRAND_NAME}`,
      description,
      images: [{ url: ogImage, alt: branch.name }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} | ${BRAND_NAME}`,
      description,
      images: [ogImage],
    },
  };
}

export default async function BranchDetailRoute({ params }: Props) {
  const { slug } = await params;
  const [branch, services] = await Promise.all([
    getServerBranchBySlug(slug),
    getServerServices(),
  ]);

  return (
    <BranchDetailPage
      initialSlug={slug}
      initialBranch={branch}
      initialServices={services}
    />
  );
}
