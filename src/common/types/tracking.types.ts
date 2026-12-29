import type { EventName } from '@common/constants';

export type DeviceType = 'mobile' | 'tablet' | 'desktop';
export type TrackEntityType = 'PRODUCT' | 'SERVICE' | 'COMBO' | 'BRANCH' | 'ORDER' | 'CAMPAIGN' | 'AFFILIATE';

export interface AttributionContext {
  utmSource: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  refCode?: string;
  landingPath: string;
  capturedAt: string;
  expiresAt: string;
}

export interface TrackingEventPayload {
  eventId: string;
  eventName: EventName;
  timestamp: string;
  sessionId: string;
  userId: string | null;
  pagePath: string;
  entityType?: TrackEntityType;
  entityId?: string;
  orderId?: string | null;
  value?: number;
  utmSource: string;
  utmMedium?: string;
  utmCampaign?: string;
  refCode?: string;
  deviceType: DeviceType;
  isSuspicious?: boolean;
  metadata?: Record<string, unknown>;
}
