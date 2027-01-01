import { Suspense } from 'react';
import PromotionsPage from '@features/dashboard/promotions/PromotionsPage';
import { PageFallback } from '../../PageFallback';

export default function AdminPromotionsRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <PromotionsPage />
    </Suspense>
  );
}
