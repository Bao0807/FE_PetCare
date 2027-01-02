import type { Metadata } from 'next';
import VnpayReturnPage from '@features/cart-checkout/VnpayReturnPage';

export const metadata: Metadata = {
  title: 'Kết quả thanh toán',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function VnpayReturnRoute() {
  return <VnpayReturnPage />;
}
