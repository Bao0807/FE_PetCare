import type { AdminOrderRecord, ConversionFunnel, FunnelStageKey, TrackingEventPayload } from '@common/types';

const keys: FunnelStageKey[] = ['visit', 'view', 'intent', 'checkout', 'purchase'];
const stageByName = new Map<string, number>([
  ['page_view', 0], ['product_view', 1], ['service_view', 1], ['select_timeslot', 2],
  ['add_to_cart', 2], ['click_cross_sell', 2], ['begin_checkout', 3], ['purchase', 4],
]);

function pct(n: number, d: number) {
  return d ? Number((100 * n / d).toFixed(1)) : 0;
}

export function mockConversionFunnel(events: TrackingEventPayload[], validOrders: AdminOrderRecord[]): ConversionFunnel {
  const progress = new Map<string, number>();
  const counts = keys.map(() => 0);
  const ordered = events.filter((e) => !e.isSuspicious && e.sessionId && stageByName.has(e.eventName))
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp) ||
      (stageByName.get(a.eventName) ?? 0) - (stageByName.get(b.eventName) ?? 0));
  for (const event of ordered) {
    const stage = stageByName.get(event.eventName);
    if (stage === undefined || (progress.get(event.sessionId) ?? 0) !== stage) continue;
    if (event.eventName === 'purchase' && !validOrders.some((o) =>
      o.trackingSessionId === event.sessionId && (o.orderId === event.orderId || o.orderCode === event.orderId)
    )) continue;
    counts[stage] += 1;
    progress.set(event.sessionId, stage + 1);
  }
  return {
    stages: keys.map((key, i) => {
      const previous = counts[Math.max(i - 1, 0)];
      return { key, sessions: counts[i], conversionPct: pct(counts[i], previous), dropOffPct: pct(previous - counts[i], previous) };
    }),
    overallConversionPct: pct(counts[4], counts[0]),
  };
}
