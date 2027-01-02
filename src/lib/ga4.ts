import { EVENT_NAMES, type EventName } from '@common/constants';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export const GA4_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || ''
).trim();

export function isStorePage(path: string) {
  return path === '/' || /^\/(san-pham|dich-vu|tap-chi|chi-nhanh|dat-lich|gio-hang|thanh-toan|chien-dich)(?:\/|$)/.test(path);
}

function initTag() {
  const id = GA4_MEASUREMENT_ID;
  if (process.env.NODE_ENV !== 'production' || !id || !isStorePage(location.pathname) ||
    location.hostname !== new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://fe-pet-care.vercel.app').hostname) return false;
  Reflect.set(window, 'ga-disable-' + id, false);
  const w = window as Window & { dataLayer?: unknown[] };
  const page = new URL(location.pathname, location.origin);
  const params = new URLSearchParams(location.search);
  for (const key of ['utm_source','utm_medium','utm_campaign','utm_content']) {
    const value = params.get(key);
    if (value && /^[\p{L}\p{N} _.-]{1,120}$/u.test(value)) page.searchParams.set(key, value);
  }
  const fields = { page_location: page.href, page_referrer: document.referrer ? new URL(document.referrer).origin : '', page_title: document.title };
  if (!w.gtag) {
    const queue = w.dataLayer ??= [];
    w.gtag = function () { queue.push(arguments); };
    w.gtag('js', new Date());
    w.gtag('config', id, { ...fields, send_page_view: false });
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(script);
  }
  w.gtag('set', fields);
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
