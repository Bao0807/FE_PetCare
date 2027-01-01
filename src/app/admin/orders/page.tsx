import { Suspense } from 'react';
import AdminOrdersPage from '@features/dashboard/orders/OrdersPage';
import { PageFallback } from '../../PageFallback';

export default function AdminOrdersRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <AdminOrdersPage />
    </Suspense>
  );
}
