import type {
  AdminOrderRecord,
  AnalyticsFilter,
  ConversionFunnel,
  FunnelStageKey,
  TrackingEventPayload,
} from '@common/types';

function clampRate(num: number, den: number): number {
  if (den <= 0) return 0;
  return Number(((num / den) * 100).toFixed(1));
}

function resolveEventCutoff(range: AnalyticsFilter['range'], anchorMs: number): number | null {
  if (range === 'all') return null;
  const days = range === '30d' ? 30 : range === '90d' ? 90 : 180;
  const anchor = new Date(anchorMs);
  anchor.setHours(0, 0, 0, 0);
  anchor.setDate(anchor.getDate() - days);
  return anchor.getTime();
}

export function mockConversionFunnel(
  events: TrackingEventPayload[],
  scopedOrders: AdminOrderRecord[],
  filter: AnalyticsFilter
): ConversionFunnel {
  const maxOrderTime = scopedOrders.reduce(
    (max, o) => Math.max(max, new Date(o.createdAt).getTime()),
    0
  );
  const cutoffMs = resolveEventCutoff(filter.range, Math.max(Date.now(), maxOrderTime));
  const hasCategoryFilter = Boolean(filter.category && filter.category !== 'ALL');

  const scopedEvents = events.filter((e) => {
    if (filter.utmSource !== 'ALL' && (e.utmSource || 'direct') !== filter.utmSource) {
      return false;
    }
    if (cutoffMs !== null && new Date(e.timestamp).getTime() < cutoffMs) {
      return false;
    }
    if (filter.selectedMonth && e.timestamp.slice(0, 7) !== filter.selectedMonth) {
      return false;
    }
    if (filter.branchId !== 'ALL') {
      const evtBranch =
        e.entityType === 'BRANCH'
          ? e.entityId
          : typeof e.metadata?.branchId === 'string'
            ? e.metadata.branchId
            : undefined;
      if (evtBranch && evtBranch !== filter.branchId) {
        return false;
      }
      if (!evtBranch && !scopedOrders.some((o) => o.trackingSessionId && o.trackingSessionId === e.sessionId)) {
        return false;
      }
    }
    if (hasCategoryFilter) {
      return false;
    }
    return true;
  });

  const eventSessions = (names: string[]): number => {
    const ids = new Set<string>();
    scopedEvents.forEach((evt, idx) => {
      if (names.includes(evt.eventName)) {
        ids.add(evt.sessionId || `evt_${idx}`);
      }
    });
    return ids.size;
  };

  if (scopedOrders.length === 0 && scopedEvents.length === 0) {
    return {
      stages: [],
      overallConversionPct: 0,
    };
  }

  const paidOrders = scopedOrders.filter(
    (o) => o.status === 'PAID' || o.status === 'PROCESSING' || o.status === 'COMPLETED'
  );

  const livePurchase = Math.max(paidOrders.length, eventSessions(['purchase_completed']));
  const liveCheckout = Math.max(scopedOrders.length, eventSessions(['begin_checkout']), livePurchase);
  const liveIntent = Math.max(
    eventSessions(['add_to_cart', 'select_service_slot']),
    Math.round(liveCheckout * 1.45)
  );
  const liveView = Math.max(eventSessions(['view_item']), Math.round(liveIntent * 1.9));
  const liveVisit = Math.max(
    eventSessions(['page_view']),
    Math.round(liveView * 2.15),
    liveView
  );

  const rawCounts: Array<{ key: FunnelStageKey; sessions: number }> = [
    { key: 'visit', sessions: liveVisit },
    { key: 'view', sessions: Math.min(liveVisit, Math.max(liveView, liveIntent)) },
    { key: 'intent', sessions: Math.min(Math.max(liveView, liveIntent), liveIntent) },
    { key: 'checkout', sessions: Math.min(liveIntent, liveCheckout) },
    { key: 'purchase', sessions: Math.min(liveCheckout, livePurchase) },
  ];

  const baseSessions = Math.max(1, rawCounts[0].sessions);
  const stages = rawCounts.map((item, idx) => {
    const prev = idx === 0 ? item.sessions : Math.max(1, rawCounts[idx - 1].sessions);
    const dropOffPct =
      idx === 0 ? 0 : Number(Math.max(0, ((prev - item.sessions) / prev) * 100).toFixed(1));
    return {
      key: item.key,
      sessions: item.sessions,
      conversionPct: clampRate(item.sessions, baseSessions),
      dropOffPct,
    };
  });

  return {
    stages,
    overallConversionPct: clampRate(rawCounts[rawCounts.length - 1].sessions, baseSessions),
  };
}
