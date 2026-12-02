const API_URL_STORAGE_KEY = 'clipfetch-api-url';

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '');
}

/**
 * Validates and normalizes a user- or env-supplied API base URL.
 * Returns '' for relative same-origin requests, or null if invalid.
 */
export function normalizeApiBaseUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const basePath =
      parsed.pathname && parsed.pathname !== '/'
        ? trimTrailingSlashes(parsed.pathname)
        : '';
    return `${parsed.origin}${basePath}`;
  } catch {
    return null;
  }
}

export function isLocalBrowserHost(): boolean {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0';
}

export function getDefaultApiBaseUrl(): string {
  const envUrl = import.meta.env.VITE_API_BASE_URL;
  if (typeof envUrl === 'string' && envUrl.trim()) {
    return normalizeApiBaseUrl(envUrl) ?? '';
  }
  return isLocalBrowserHost() ? '' : 'http://localhost:3001';
}

export function hasStoredApiBaseUrl(): boolean {
  try {
    return window.localStorage.getItem(API_URL_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

export function getApiBaseUrl(): string {
  try {
    const stored = window.localStorage.getItem(API_URL_STORAGE_KEY);
    if (stored !== null) {
      return normalizeApiBaseUrl(stored) ?? getDefaultApiBaseUrl();
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultApiBaseUrl();
}

export function saveApiBaseUrl(raw: string): string | null {
  const normalized = normalizeApiBaseUrl(raw);
  if (normalized === null) {
    return null;
  }
  try {
    if (!normalized) {
      window.localStorage.removeItem(API_URL_STORAGE_KEY);
    } else {
      window.localStorage.setItem(API_URL_STORAGE_KEY, normalized);
    }
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export function buildApiUrl(path: string, baseUrl = getApiBaseUrl()): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return baseUrl ? `${baseUrl}${cleanPath}` : cleanPath;
}
