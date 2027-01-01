import type { Metadata } from 'next';
import { RequireCustomerAuth } from '@features/account/components/RequireCustomerAuth';
import CheckoutPage from '@features/cart-checkout/CheckoutPage';

export const metadata: Metadata = {
  title: 'Thanh toán đơn hàng',
  robots: { index: false, follow: false },
};

export default function CheckoutRoute() {
  return (
    <RequireCustomerAuth>
      <CheckoutPage />
    </RequireCustomerAuth>
  );
}
