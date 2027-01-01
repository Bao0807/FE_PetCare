import { Suspense } from 'react';
import SupportInboxPage from '@features/support-chat/SupportInboxPage';
import { PageFallback } from '../../../PageFallback';

export default function StaffMessagesRoute() {
  return (
    <Suspense fallback={<PageFallback />}>
      <SupportInboxPage />
    </Suspense>
  );
}
