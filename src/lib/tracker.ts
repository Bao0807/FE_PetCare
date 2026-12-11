import {
  API_ENDPOINTS,
  ATTRIBUTION_TTL_DAYS,
  EVENT_NAMES,
  STORAGE_KEYS,
  type EventName,
} from '@common/constants';
import type {
  AttributionContext,
  DeviceType,
  TrackEntityType,
  TrackingEventPayload,
} from '@common/types';
import { API_BASE_URL, USE_MOCK } from './apiClient';

interface TrackInput {
  eventName: EventName;
  entityType?: TrackEntityType;
  entityId?: string;
  orderId?: string | null;
  value?: number;
  metadata?: Record<string, unknown>;
}

const recentSignatureTimestamps = new Map<string, number>();
let eventQueue: TrackingEventPayload[] = [];
let flushTimer: number | null = null;

function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export function detectDeviceType(): DeviceType {
  if (typeof window === 'undefined') return 'desktop';
  const width = window.innerWidth;
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(STORAGE_KEYS.SESSION_ID);
    if (existing) return existing;
    const created = generateId('sess');
    sessionStorage.setItem(STORAGE_KEYS.SESSION_ID, created);
    return created;
  } catch {
    return generateId('sess');
  }
}

function getCurrentUserId(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { user?: { id?: string } | null } };
    return parsed?.state?.user?.id ?? null;
  } catch {
    return null;
  }
}

export function getAttribution(): AttributionContext {
  const fallback: AttributionContext = {
    utmSource: 'direct',
    landingPath: typeof window !== 'undefined' ? window.location.pathname : '/',
    capturedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ATTRIBUTION_TTL_DAYS * 86400000).toISOString(),
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ATTRIBUTION);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as AttributionContext;
    if (new Date(parsed.expiresAt).getTime() < Date.now()) {
      localStorage.removeItem(STORAGE_KEYS.ATTRIBUTION);
      return fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

export function captureAttributionFromUrl(search: string, pathname: string): {
  attribution: AttributionContext;
  hasNewRef: boolean;
} {
  const params = new URLSearchParams(search);
  const utmSource = params.get('utm_source')?.trim();
  const utmMedium = params.get('utm_medium')?.trim() || undefined;
  const utmCampaign = params.get('utm_campaign')?.trim() || undefined;
  const utmContent = params.get('utm_content')?.trim() || undefined;
  const refCode = params.get('ref')?.trim() || undefined;

  const current = getAttribution();
  if (!utmSource && !utmMedium && !utmCampaign && !refCode) {
    return { attribution: current, hasNewRef: false };
  }

  const next: AttributionContext = {
    utmSource: utmSource || (refCode ? 'affiliate' : current.utmSource || 'direct'),
    utmMedium: utmMedium || (refCode ? 'referral' : current.utmMedium),
    utmCampaign: utmCampaign || current.utmCampaign,
    utmContent: utmContent || current.utmContent,
    refCode: refCode || current.refCode,
    landingPath: pathname,
    capturedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + ATTRIBUTION_TTL_DAYS * 86400000).toISOString(),
  };

  try {
    localStorage.setItem(STORAGE_KEYS.ATTRIBUTION, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }

  return { attribution: next, hasNewRef: Boolean(refCode) };
}

function isOrderAlreadyTracked(orderId: string): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PURCHASED_ORDERS);
    const ids: string[] = raw ? JSON.parse(raw) : [];
    return ids.includes(orderId);
  } catch {
    return false;
  }
}

function markOrderTracked(orderId: string): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PURCHASED_ORDERS);
    const ids: string[] = raw ? JSON.parse(raw) : [];
    if (!ids.includes(orderId)) {
      localStorage.setItem(STORAGE_KEYS.PURCHASED_ORDERS, JSON.stringify([...ids.slice(-49), orderId]));
    }
  } catch {
    // Ignore storage error
  }
}

function saveEventsLocally(events: TrackingEventPayload[]): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MOCK_EVENTS);
    const prev: TrackingEventPayload[] = raw ? JSON.parse(raw) : [];
    const next = [...events, ...prev].slice(0, 100);
    localStorage.setItem(STORAGE_KEYS.MOCK_EVENTS, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
}

export function flushEvents(): void {
  if (eventQueue.length === 0) return;
  const batch = [...eventQueue];
  eventQueue = [];

  saveEventsLocally(batch);

  if (USE_MOCK) return;

  const url = `${API_BASE_URL}${API_ENDPOINTS.EVENTS.BATCH}`;
  const payload = JSON.stringify({ events: batch });

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const blob = new Blob([payload], { type: 'application/json' });
    const sent = navigator.sendBeacon(url, blob);
    if (sent) return;
  }

  void fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: payload,
    keepalive: true,
  }).catch(() => {
    // Non-blocking telemetry failure
  });
}

export function trackEvent(input: TrackInput): void {
  if (input.eventName === EVENT_NAMES.PURCHASE && input.orderId) {
    if (isOrderAlreadyTracked(input.orderId)) return;
    markOrderTracked(input.orderId);
  }

  const sig = `${input.eventName}:${input.entityId ?? ''}:${typeof window !== 'undefined' ? window.location.pathname : ''}`;
  const now = Date.now();
  const lastAt = recentSignatureTimestamps.get(sig) ?? 0;
  if (input.eventName !== EVENT_NAMES.PURCHASE && now - lastAt < 1500) {
    return;
  }
  recentSignatureTimestamps.set(sig, now);

  const attribution = getAttribution();
  const event: TrackingEventPayload = {
    eventId: generateId('evt'),
    eventName: input.eventName,
    timestamp: new Date().toISOString(),
    sessionId: getOrCreateSessionId(),
    userId: getCurrentUserId(),
    pagePath: typeof window !== 'undefined' ? window.location.pathname : '/',
    entityType: input.entityType,
    entityId: input.entityId,
    orderId: input.orderId ?? null,
    value: input.value,
    utmSource: attribution.utmSource,
    utmMedium: attribution.utmMedium,
    utmCampaign: attribution.utmCampaign,
    refCode: attribution.refCode,
    deviceType: detectDeviceType(),
    metadata: input.metadata,
  };

  eventQueue.push(event);

  if (eventQueue.length >= 5 || input.eventName === EVENT_NAMES.PURCHASE) {
    flushEvents();
    return;
  }

  if (flushTimer) window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    flushEvents();
    flushTimer = null;
  }, 1500);
}

if (typeof window !== 'undefined') {
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushEvents();
  });
}
