'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { EVENT_NAMES } from '@common/constants';
import { captureAttributionFromUrl, trackEvent } from '@lib/tracker';

export function useUtmCapture() {
  const pathname = usePathname() || '/';

  useEffect(() => {
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const { attribution, hasNewRef } = captureAttributionFromUrl(search, pathname);

    if (hasNewRef && attribution.refCode) {
      trackEvent({
        eventName: EVENT_NAMES.AFFILIATE_CLICK,
        entityType: 'AFFILIATE',
        entityId: attribution.refCode,
        metadata: { landingPath: pathname },
      });
    }

    trackEvent({
      eventName: EVENT_NAMES.PAGE_VIEW,
      metadata: { search: search || undefined },
    });
  }, [pathname]);
}
