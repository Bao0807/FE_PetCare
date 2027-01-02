export function isStorePage(path: string) {
  return path === '/' || /^\/(san-pham|dich-vu|tap-chi|chi-nhanh|dat-lich|gio-hang|thanh-toan|chien-dich)(?:\/|$)/.test(path);
}

export function publicPageUrl(url: URL) {
  const page = new URL(url.pathname, url.origin);
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    const value = url.searchParams.get(key);
    if (value && /^[\p{L}\p{N} _.-]{1,120}$/u.test(value)) page.searchParams.set(key, value);
  }
  return page.href;
}
