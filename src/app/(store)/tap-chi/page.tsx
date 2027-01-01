import type { Metadata } from 'next';
import { BRAND_NAME, ROUTES } from '@common/constants';
import JournalListPage from '@features/journal/JournalListPage';

export const metadata: Metadata = {
  title: 'Tạp chí Chăm sóc Thú cưng, Spa & Dinh dưỡng Thú y',
  description: `Cẩm nang chăm sóc da lông, lịch khám thú y, kinh nghiệm chọn hạt và bí quyết spa giảm stress cho chó mèo đô thị biên soạn bởi đội ngũ ${BRAND_NAME}.`,
  alternates: { canonical: ROUTES.JOURNAL },
};

export default function JournalRoute() {
  return <JournalListPage />;
}
