import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BRAND_NAME, routeHelpers } from '@common/constants';
import BranchDetailPage from '@features/branches/BranchDetailPage';
import { buildPageMetadata } from '@lib/seo';
import { getServerBranchBySlug, getServerServices } from '@lib/server-api';

export const revalidate = 600;

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data: branch, notFound: missing } = await getServerBranchBySlug(slug);

  if (!branch && !missing) return {};
  if (!branch) {
    return {
      title: 'Không tìm thấy chi nhánh',
      robots: { index: false, follow: true },
    };
  }

  return buildPageMetadata({
    title: `${branch.name} — Spa & Phòng khám Thú y ${branch.district}`,
    description: `Đặt lịch Spa, tiêm phòng và mua phụ kiện thú cưng tại ${BRAND_NAME} — ${branch.name} (${branch.address}). Mở cửa ${branch.openHours}.`,
    canonicalPath: routeHelpers.branchDetail(branch.slug),
    image: branch.imageUrl,
    imageAlt: branch.name,
  });
}

export default async function BranchDetailRoute({ params }: Props) {
  const { slug } = await params;
  const [{ data: branch, notFound: isNotFound }, services] = await Promise.all([
    getServerBranchBySlug(slug),
    getServerServices(),
  ]);

  if (isNotFound) {
    notFound();
  }

  return (
    <BranchDetailPage
      initialSlug={slug}
      initialBranch={branch}
      initialServices={services}
    />
  );
}
