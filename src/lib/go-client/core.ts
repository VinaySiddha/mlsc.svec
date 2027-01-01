/**
 * Universal (Browser + SSR) HTTP client for the Go backend (`backend-go/`).
 *
 * Reads `NEXT_PUBLIC_GO_API_URL` in the browser and `GO_API_URL || NEXT_PUBLIC_GO_API_URL`
 * on the server. Automatically attaches `session` JWT cookie / Bearer token or Firebase ID token.
 */

export function getGoApiBaseUrl(): string | null {
  const raw =
    typeof window === 'undefined'
      ? process.env.GO_API_URL || process.env.NEXT_PUBLIC_GO_API_URL || ''
      : process.env.NEXT_PUBLIC_GO_API_URL || '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  return trimmed || null;
}

export function isGoApiConfigured(): boolean {
  return getGoApiBaseUrl() !== null;
}

export function getBrowserCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function setBrowserCookie(name: string, value: string, maxAgeSeconds = 86400): void {
  if (typeof document === 'undefined') return;
  const secure = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

export function clearBrowserCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export async function getCookieValue(name: string): Promise<string | null> {
  if (typeof window !== 'undefined') {
    return getBrowserCookie(name);
  }
  try {
    const { cookies } = await import('next/headers');
    const store = await cookies();
    return store.get(name)?.value || null;
  } catch {
    return null;
  }
}

const TOKEN_STORAGE_KEY = 'mlsc_admin_token';

export function setBrowserSessionToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  setBrowserCookie('session', token, 86400);
}

export function clearBrowserSessionToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  clearBrowserCookie('session');
}

async function resolveBrowserBearerToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (stored) return stored;
  } catch {
    // Ignore storage errors
  }
  const sessionCookie = getBrowserCookie('session');
  if (sessionCookie) return sessionCookie;
  try {
    const { auth } = await import('@/lib/firebase');
    if (auth?.currentUser) {
      return await auth.currentUser.getIdToken();
    }
  } catch {
    // Ignore when Firebase client auth is uninitialized
  }
  return null;
}

export async function goFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const base = getGoApiBaseUrl();
  if (!base) {
    return {
      ok: false,
      status: 0,
      error: 'NEXT_PUBLIC_GO_API_URL (or GO_API_URL) is not configured.',
    };
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  if (typeof window === 'undefined') {
    const sessionToken = await getCookieValue('session');
    if (sessionToken) {
      if (!headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${sessionToken}`);
      }
      if (!headers.has('Cookie')) {
        headers.set('Cookie', `session=${sessionToken}`);
      }
    }
  } else {
    const bearer = await resolveBrowserBearerToken();
    if (bearer && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${bearer}`);
    }
  }

  try {
    const res = await fetch(`${base}${normalizedPath}`, {
      ...init,
      headers,
      credentials: typeof window !== 'undefined' ? 'include' : undefined,
      cache: 'no-store',
      signal: init.signal ?? AbortSignal.timeout(15_000),
    });

    if (!res.ok) {
      const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
      return {
        ok: false,
        status: res.status,
        error: errBody?.error || `Go API returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as T;
    return { ok: true, data };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      error: err?.message || 'Go API unreachable.',
    };
  }
}
