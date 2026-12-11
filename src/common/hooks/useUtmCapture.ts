import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { EVENT_NAMES } from '@common/constants';
import { captureAttributionFromUrl, trackEvent } from '@lib/tracker';

export function useUtmCapture() {
  const location = useLocation();

  useEffect(() => {
    const { attribution, hasNewRef } = captureAttributionFromUrl(
      location.search,
      location.pathname
    );

    if (hasNewRef && attribution.refCode) {
      trackEvent({
        eventName: EVENT_NAMES.AFFILIATE_CLICK,
        entityType: 'AFFILIATE',
        entityId: attribution.refCode,
        metadata: { landingPath: location.pathname },
      });
    }

    trackEvent({
      eventName: EVENT_NAMES.PAGE_VIEW,
      metadata: { search: location.search || undefined },
    });
  }, [location.pathname, location.search]);
}
