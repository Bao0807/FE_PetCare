import type { AdminOrderRecord, AnalyticsFilter, ConversionFunnel, FunnelStageKey, TrackingEventPayload } from '@common/types';

const STAGES: FunnelStageKey[] = ['visit', 'view', 'intent', 'checkout', 'purchase'];
const EVENT_STAGES: Partial<Record<TrackingEventPayload['eventName'], number>> = {
  page_view: 0,
  product_view: 1,
  service_view: 1,
  select_timeslot: 2,
  add_to_cart: 2,
  click_cross_sell: 2,
  begin_checkout: 3,
  purchase: 4,
};

export function mockConversionFunnel(
  events: TrackingEventPayload[],
  orders: AdminOrderRecord[],
  filter: AnalyticsFilter,
): ConversionFunnel {
  const acceptedOrders = new Map<string, AdminOrderRecord>();
  for (const order of orders) {
    if (['PAID', 'COMPLETED', 'PROCESSING'].includes(order.status)) {
      acceptedOrders.set(order.orderId, order);
      acceptedOrders.set(order.orderCode, order);
    }
  }

  const cutoff = filter.range === 'all' ? 0 : Date.now() - Number.parseInt(filter.range, 10) * 86400000;
  const scopedEvents = events.filter((event) =>
    new Date(event.timestamp).getTime() >= cutoff
    && (!filter.selectedMonth || event.timestamp.slice(0, 7) === filter.selectedMonth)
    && (filter.utmSource === 'ALL' || event.utmSource === filter.utmSource)
  );
  const branchSessions = new Set(scopedEvents.filter((event) =>
    event.metadata?.branchId === filter.branchId
    || (event.entityType === 'BRANCH' && event.entityId === filter.branchId)
    || acceptedOrders.get(event.orderId ?? '')?.branchId === filter.branchId
  ).map((event) => event.sessionId));

  const counts = STAGES.map(() => 0);
  const progress = new Map<string, number>();
  scopedEvents.sort((a, b) => a.timestamp.localeCompare(b.timestamp)
    || (EVENT_STAGES[a.eventName] ?? -1) - (EVENT_STAGES[b.eventName] ?? -1));

  for (const event of scopedEvents) {
    if (filter.branchId !== 'ALL' && !branchSessions.has(event.sessionId)) continue;
    const stage = EVENT_STAGES[event.eventName];
    if (stage === undefined || !event.sessionId || stage !== (progress.get(event.sessionId) ?? 0)) continue;
    if (stage === STAGES.length - 1) {
      const order = acceptedOrders.get(event.orderId ?? '');
      if (!order || order.trackingSessionId !== event.sessionId) continue;
    }
    counts[stage]++;
    progress.set(event.sessionId, stage + 1);
  }

  const percentage = (value: number, base: number) => base > 0 ? Math.round(value * 1000 / base) / 10 : 0;
  return {
    stages: STAGES.map((key, index) => {
      const previous = counts[Math.max(0, index - 1)];
      return {
        key,
        sessions: counts[index],
        conversionPct: percentage(counts[index], previous),
        dropOffPct: percentage(previous - counts[index], previous),
      };
    }),
    overallConversionPct: percentage(counts[counts.length - 1], counts[0]),
  };
}
