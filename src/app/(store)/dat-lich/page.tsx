import { Suspense } from 'react';
import type { Metadata } from 'next';
import { BRAND_NAME, ROUTES } from '@common/constants';
import BookingPage from '@features/booking/BookingPage';
import { PageFallback } from '../../PageFallback';

export const metadata: Metadata = {
  title: 'Đặt lịch Spa & Khám Thú y Online Theo Khung Giờ Thực Tế',
  description: `Chọn chi nhánh, chọn thú cưng và giữ chỗ khung giờ Spa hoặc khám thú y còn trống tức thì kèm vé QR check-in nhanh tại ${BRAND_NAME}.`,
  alternates: { canonical: ROUTES.BOOKING },
};

export default function BookingRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <BookingPage />
    </Suspense>
  );
}
