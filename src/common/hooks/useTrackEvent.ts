'use client';

import { useCallback } from 'react';
import { trackEvent } from '@lib/tracker';

export function useTrackEvent() {
  return useCallback(trackEvent, []);
}
