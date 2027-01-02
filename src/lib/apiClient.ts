import { STORAGE_KEYS } from '@common/constants';

export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK === 'true';
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080/api'
).replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function isJwtExpired(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (typeof payload.exp !== 'number') return false;
    return payload.exp * 1000 <= Date.now() - 5000;
  } catch {
    return false;
  }
}

function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTH);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { accessToken?: string | null } };
    const token = parsed?.state?.accessToken ?? null;
    if (token && isJwtExpired(token)) {
      localStorage.removeItem(STORAGE_KEYS.AUTH);
      window.dispatchEvent(new CustomEvent('petcare:unauthorized'));
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const { timeoutMs = 30000, headers, signal: externalSignal, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const token = getStoredToken();
  const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData;
  const mergedHeaders: HeadersInit = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...rest,
      headers: mergedHeaders,
      signal: controller.signal,
    });

    const isAuthCredentialEndpoint =
      endpoint.startsWith('/auth/login') || endpoint.startsWith('/auth/register');

    if (response.status === 401 && Boolean(token) && !isAuthCredentialEndpoint) {
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem(STORAGE_KEYS.AUTH);
        } catch {
          // Ignore storage errors
        }
        window.dispatchEvent(new CustomEvent('petcare:unauthorized'));
      }
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const rawText = await response.text();
    const isJson = response.headers.get('content-type')?.includes('application/json');
    let body: unknown = rawText || undefined;
    if (rawText && isJson) {
      try {
        body = JSON.parse(rawText);
      } catch {
        body = rawText;
      }
    }

    if (!response.ok) {
      const msg =
        typeof body === 'object' && body && 'message' in body
          ? String((body as { message: unknown }).message)
          : `Yêu cầu thất bại (${response.status})`;
      throw new ApiError(msg, response.status, body);
    }

    return body as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Máy chủ đang khởi động hoặc phản hồi chậm, vui lòng thử lại.', 408);
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}
