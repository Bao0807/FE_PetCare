import { EVENT_NAMES, type EventName } from '@common/constants';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export const GA4_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || ''
).trim();

export function forwardEventToGa4(input: {
  eventName: EventName;
  entityType?: string;
  entityId?: string;
  orderId?: string | null;
  value?: number;
  metadata?: Record<string, unknown>;
}): void {
  if (typeof window === 'undefined' || !GA4_MEASUREMENT_ID || typeof window.gtag !== 'function') {
    return;
  }

  try {
    switch (input.eventName) {
      case EVENT_NAMES.PAGE_VIEW:
        // Automatic page_view is already tracked by @next/third-parties/google <GoogleAnalytics />.
        // Skip forwarding here to prevent double-counting GA4 pageviews.
        break;
      case EVENT_NAMES.PRODUCT_VIEW:
      case EVENT_NAMES.SERVICE_VIEW:
        window.gtag('event', 'view_item', {
          currency: 'VND',
          value: input.value ?? 0,
          items: [
            {
              item_id: input.entityId ?? 'unknown',
              item_category: input.entityType,
            },
          ],
        });
        break;
      case EVENT_NAMES.ADD_TO_CART:
        window.gtag('event', 'add_to_cart', {
          currency: 'VND',
          value: input.value ?? 0,
          items: [
            {
              item_id: input.entityId ?? 'unknown',
              item_category: input.entityType,
            },
          ],
        });
        break;
      case EVENT_NAMES.BEGIN_CHECKOUT:
        window.gtag('event', 'begin_checkout', {
          currency: 'VND',
          value: input.value ?? 0,
        });
        break;
      case EVENT_NAMES.PURCHASE:
        window.gtag('event', 'purchase', {
          transaction_id: input.orderId ?? undefined,
          currency: 'VND',
          value: input.value ?? 0,
        });
        break;
      default:
        window.gtag('event', input.eventName.toLowerCase(), {
          entity_type: input.entityType,
          entity_id: input.entityId,
          value: input.value,
          ...(input.metadata ?? {}),
        });
    }
  } catch {
    // Analytics must never break user flows
  }
}
