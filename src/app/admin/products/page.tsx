import { Suspense } from 'react';
import AdminProductsPage from '@features/dashboard/catalog/ProductsPage';
import { PageFallback } from '../../PageFallback';

export default function AdminProductsRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <AdminProductsPage />
    </Suspense>
  );
}
