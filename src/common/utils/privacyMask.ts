/**
 * Privacy masking helpers for customer PII displayed on read-only account screens.
 * Prevents shoulder-surfing when users open their profile in public spaces.
 */

export function maskEmail(email: string): string {
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return '••••••';

  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex);
  if (local.length === 1) return `*${domain}`;
  if (local.length === 2) return `${local[0]}*${domain}`;

  const visiblePrefix = local.slice(0, 2);
  const maskedCount = Math.min(Math.max(local.length - 2, 3), 6);
  return `${visiblePrefix}${'*'.repeat(maskedCount)}${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return '••••••';

  const head = digits.slice(0, Math.min(4, digits.length - 4));
  const tail = digits.slice(-3);
  return `${head} *** ${tail}`;
}

export function maskAddress(address?: string): string {
  if (!address?.trim()) return '';
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 3) {
    return `••••••, ${parts.slice(-2).join(', ')}`;
  }
  if (parts.length === 2) {
    return `••••••, ${parts[1]}`;
  }
  const single = parts[0];
  return single.length > 8 ? `•••••• ${single.slice(-6)}` : '••••••';
}
