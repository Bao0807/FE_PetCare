import { Suspense } from 'react';
import DashboardOverviewPage from '@features/dashboard/overview/DashboardOverviewPage';
import { PageFallback } from '../PageFallback';

export default function AdminOverviewRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <DashboardOverviewPage />
    </Suspense>
  );
}
