import { Suspense } from 'react';
import AccountOrdersPage from '@features/account/pages/AccountOrdersPage';
import { PageFallback } from '../../../PageFallback';

export default function AccountOrdersRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <AccountOrdersPage />
    </Suspense>
  );
}
