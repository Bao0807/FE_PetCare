import { Suspense } from 'react';
import AdminServicesPage from '@features/dashboard/catalog/ServicesPage';
import { PageFallback } from '../../PageFallback';

export default function AdminServicesRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <AdminServicesPage />
    </Suspense>
  );
}
