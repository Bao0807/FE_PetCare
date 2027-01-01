import type { Metadata } from 'next';
import { BRAND_NAME, ROUTES } from '@common/constants';
import JournalListPage from '@features/journal/JournalListPage';
import { buildPageMetadata } from '@lib/seo';

export const metadata: Metadata = buildPageMetadata({
  title: 'Tạp chí Chăm sóc Thú cưng, Spa & Dinh dưỡng Thú y',
  description: `Cẩm nang chăm sóc da lông, lịch khám thú y, kinh nghiệm chọn hạt và bí quyết spa giảm stress cho chó mèo đô thị biên soạn bởi đội ngũ ${BRAND_NAME}.`,
  canonicalPath: ROUTES.JOURNAL,
  image: '/images/journal-editorial.webp',
});

export default function JournalRoute() {
  return <JournalListPage />;
}
