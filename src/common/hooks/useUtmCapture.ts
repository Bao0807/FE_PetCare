'use client';

import { isStorePage } from '@lib/ga4';
import { useEffect } from 'react';
import { EVENT_NAMES } from '@common/constants';
import { useLocation } from '@lib/router-compat';
import { captureAttributionFromUrl, trackEvent } from '@lib/tracker';

export function useUtmCapture() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (!isStorePage(pathname)) return;
    const rawSearch = search || (typeof window !== 'undefined' ? window.location.search : '');
    const { attribution, hasNewRef } = captureAttributionFromUrl(rawSearch, pathname);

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
    });
  }, [pathname, search]);
}
