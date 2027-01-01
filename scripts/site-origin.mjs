const DEFAULT_SITE_ORIGIN = 'https://fe-pet-care.vercel.app';

export function resolveSiteOrigin(siteUrl, apiBaseUrl, vercelProductionHost) {
  const configured = siteUrl?.trim();
  if (configured && URL.canParse(configured)) {
    const url = new URL(configured);
    const apiOrigin = apiBaseUrl && URL.canParse(apiBaseUrl) ? new URL(apiBaseUrl).origin : null;
    if (
      ['https:', 'http:'].includes(url.protocol)
      && url.pathname === '/'
      && !url.search && !url.hash && !url.username && !url.password
      && url.origin !== apiOrigin
    ) {
      return url.origin;
    }
  }

  return vercelProductionHost ? `https://${vercelProductionHost}` : DEFAULT_SITE_ORIGIN;
}
