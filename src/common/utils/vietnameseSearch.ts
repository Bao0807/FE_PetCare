/**
 * Normalizes Vietnamese text (including đ/Đ and combining accents) into lowercase ASCII
 * for accent-insensitive search matching.
 */
export function normalizeVietnameseText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesVietnameseQuery(haystack: string, query: string): boolean {
  const normalizedQuery = normalizeVietnameseText(query);
  if (!normalizedQuery) return true;
  const normalizedHaystack = normalizeVietnameseText(haystack);
  if (normalizedHaystack.includes(normalizedQuery)) return true;
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (tokens.length <= 1) return false;
  return tokens.every((token) => normalizedHaystack.includes(token));
}
