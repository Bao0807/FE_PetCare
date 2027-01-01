declare global {
  interface Window {
    dataLayer?: IArguments[];
    gtag?: (...args: unknown[]) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

// Keep private screens and payment callback parameters out of the public web stream.
function isStorefront(url: Location | URL) {
  if (/^\/(admin|staff|tai-khoan|payment|dang-nhap|dang-ky)(\/|$)/i.test(url.pathname)) {
    return false;
  }
  for (const key of new URLSearchParams(url.search).keys()) {
    if (!/^(utm_\w+|gclid|fbclid|ref|branchId|serviceId|comboId)$/i.test(key)) return false;
  }
  return true;
}

export function createAnalyticsSync(
  win: Window,
  measurementId: string | undefined,
  siteOrigin: string | undefined,
) {
  const id = measurementId?.trim();
  if (!id || !/^G-[A-Z0-9]+$/.test(id) || win.location.origin !== siteOrigin) return;

  const optOut = `ga-disable-${id}` as const;
  if (win[optOut]) return;
  let installed = false;
  let lastUrl = '';
  let privateReferrer = false;
  let paused = false;

  return () => {
    if (win.location.href === lastUrl) return;
    lastUrl = win.location.href;
    const enabled = isStorefront(win.location);
    if (installed) {
      // Enhanced Measurement attaches the previous URL to the next page_view.
      // Suppress that transition too, including when the router notifies twice.
      if (win[optOut] && !paused) return;
      paused = !enabled || privateReferrer;
      privateReferrer = !enabled;
      win[optOut] = paused;
      return;
    }
    if (!enabled || win[optOut]) return;

    // Enhanced Measurement handles History API navigation. Never forward the
    // internal page_view or its customer/session metadata to Google a second time.
    const queue = (win.dataLayer ??= []);
    win.gtag ??= function () { queue.push(arguments); };
    win.gtag('js', new Date());
    const referrer = win.document.referrer;
    const privateSource = referrer && referrer.startsWith(siteOrigin + '/')
      && !isStorefront(new URL(referrer));
    win.gtag('config', id, {
      ...(privateSource ? { page_referrer: siteOrigin + '/' } : {}),
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });

    const script = win.document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    win.document.head.appendChild(script);
    installed = true;
  };
}
