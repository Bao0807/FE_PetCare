import type { Metadata } from 'next';
import { RequireCustomerAuth } from '@features/account/components/RequireCustomerAuth';
import CartPage from '@features/cart-checkout/CartPage';

export const metadata: Metadata = {
  title: 'Giỏ hàng',
  robots: { index: false, follow: false },
};

export default function CartRoute() {
  return (
    <RequireCustomerAuth>
      <CartPage />
    </RequireCustomerAuth>
  );
}
