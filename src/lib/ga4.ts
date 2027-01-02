import { isStorePage, publicPageUrl } from './analyticsPrivacy';
export { isStorePage } from './analyticsPrivacy';
import { EVENT_NAMES, type EventName } from '@common/constants';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export const GA4_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || ''
).trim();

function initTag() {
  const id = GA4_MEASUREMENT_ID;
  if (process.env.NODE_ENV !== 'production' || !id || !isStorePage(location.pathname) ||
    location.hostname !== new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://fe-pet-care.vercel.app').hostname) return false;
  const w = window as Window & { dataLayer?: unknown[] };
  const fields = { page_location: publicPageUrl(new URL(location.href)), page_referrer: document.referrer ? new URL(document.referrer).origin : '', page_title: document.title };
  if (!w.gtag) {
    // A previously loaded tag may also emit automatic events during SPA navigation.
    Object.defineProperty(window, 'ga-disable-' + id, {
      configurable: true,
      get: () => !isStorePage(location.pathname),
    });
    const queue = w.dataLayer ??= [];
    w.gtag = function () { queue.push(arguments); };
    w.gtag('js', new Date());
    w.gtag('set', fields);
    w.gtag('config', id, { send_page_view: false });
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(script);
  } else {
    w.gtag('set', fields);
  }
  return true;
}

export async function analyticsIds() {
  const tag = window.gtag;
  if (!tag || !GA4_MEASUREMENT_ID) return {};
  const read = (field: string) => new Promise<string | undefined>(resolve => {
    const timer = setTimeout(() => resolve(undefined), 250);
    try {
      tag('get', GA4_MEASUREMENT_ID, field, (value: unknown) => {
        clearTimeout(timer);
        resolve(value ? String(value) : undefined);
      });
    } catch { resolve(undefined); }
  });
  const [gaClientId, gaSessionId] = await Promise.all([read('client_id'), read('session_id')]);
  return { gaClientId, gaSessionId };
}

export function forwardEventToGa4(input: {
  eventName: EventName;
  entityType?: string;
  entityId?: string;
  orderId?: string | null;
  value?: number;
  metadata?: Record<string, unknown>;
}): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    if (!initTag() || !window.gtag) return;
    switch (input.eventName) {
      case EVENT_NAMES.PAGE_VIEW:
        window.gtag('event', 'page_view');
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
        // Only a committed payment on the server can generate this event.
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
