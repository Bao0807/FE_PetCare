const RAW_R2_PUBLIC_URL = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || '')
  .trim()
  .replace(/\/+$/, '');
const DEFAULT_FALLBACK_IMAGE = '/images/prod-kibble-dog.webp';

export const R2_PUBLIC_URL = RAW_R2_PUBLIC_URL;

const R2_OBJECT_KEY_PATTERN =
  /^(products|services|chat|reviews)\/[a-zA-Z0-9][a-zA-Z0-9/_.-]{1,420}\.(jpg|jpeg|png|webp|gif|avif|mp4|webm|mov)$/i;

const VIDEO_EXTENSION_PATTERN = /\.(mp4|webm|mov)(\?.*)?$/i;

/**
 * Checks whether a stored image reference is a Cloudflare R2 Object Key
 * (e.g. "products/2026/12/a1b2c3d4e5f6-hat-royal-canin.webp") rather than
 * a full URL or a local /images/... static asset.
 */
export function isR2ObjectKey(value?: string | null): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.includes('..') ||
    trimmed.includes('//')
  ) {
    return false;
  }
  return R2_OBJECT_KEY_PATTERN.test(trimmed);
}

/**
 * Resolves a Product/Service image reference (R2 Object Key, legacy /images/... path,
 * or full https:// URL) into a browser-loadable Public Image URL by combining
 * VITE_R2_PUBLIC_URL + Object Key when applicable.
 */
export function resolveImageUrl(
  imageKeyOrUrl?: string | null,
  fallback: string = DEFAULT_FALLBACK_IMAGE
): string {
  if (!imageKeyOrUrl || !imageKeyOrUrl.trim()) {
    return fallback;
  }
  const trimmed = imageKeyOrUrl.trim();
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  const cleanKey = trimmed.replace(/^\/+/, '');
  return R2_PUBLIC_URL ? `${R2_PUBLIC_URL}/${cleanKey}` : `/${cleanKey}`;
}

/**
 * Resolves a chat/review media attachment (image or video R2 Object Key or URL)
 * without substituting a product fallback image when empty.
 */
export function resolveMediaUrl(mediaKeyOrUrl?: string | null): string {
  if (!mediaKeyOrUrl || !mediaKeyOrUrl.trim()) {
    return '';
  }
  const trimmed = mediaKeyOrUrl.trim();
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  const cleanKey = trimmed.replace(/^\/+/, '');
  return R2_PUBLIC_URL ? `${R2_PUBLIC_URL}/${cleanKey}` : `/${cleanKey}`;
}

export function isVideoMedia(media: {
  mediaType?: string | null;
  contentType?: string | null;
  url?: string | null;
  objectKey?: string | null;
}): boolean {
  if (media.mediaType?.toUpperCase() === 'VIDEO') return true;
  if (media.contentType?.toLowerCase().startsWith('video/')) return true;
  return VIDEO_EXTENSION_PATTERN.test(media.objectKey || media.url || '');
}

/**
 * Resolves an image reference to an absolute URL suitable for og:image & JSON-LD structured data.
 */
export function resolveAbsoluteImageUrl(
  imageKeyOrUrl: string | null | undefined,
  siteUrl: string
): string {
  const resolved = resolveImageUrl(imageKeyOrUrl);
  if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
    return resolved;
  }
  const base = siteUrl.replace(/\/+$/, '');
  const path = resolved.startsWith('/') ? resolved : `/${resolved}`;
  return `${base}${path}`;
}
