import { cookies } from 'next/headers';

/**
 * Typed Next.js server-side client for the Go backend (`backend-go/`).
 *
 * Zero-downtime feature flag:
 * - Set `GO_API_URL` (e.g. `https://mlsc-api-xxxx.us-central1.run.app` or `http://127.0.0.1:8080`)
 *   to route SSR & Server Action requests through the Go backend.
 * - Forwards the verified `session` cookie automatically for authenticated endpoints.
 */
export function getGoApiUrl(): string | null {
  const raw = process.env.GO_API_URL || process.env.NEXT_PUBLIC_GO_API_URL || '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  return trimmed || null;
}

export function isGoApiEnabled(): boolean {
  return getGoApiUrl() !== null;
}

export async function goApiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  const base = getGoApiUrl();
  if (!base) {
    return { ok: false, status: 0, error: 'GO_API_URL is not configured.' };
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('session')?.value;
    if (sessionToken && !headers.has('Cookie')) {
      headers.set('Cookie', `session=${sessionToken}`);
    }
  } catch {
    // Non-request context; proceed without cookies
  }

  try {
    const res = await fetch(`${base}${normalizedPath}`, {
      ...init,
      headers,
      cache: 'no-store',
      signal: init.signal ?? AbortSignal.timeout(12_000),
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
