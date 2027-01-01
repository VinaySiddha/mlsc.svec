import {
  clearBrowserSessionToken,
  goFetch,
  setBrowserSessionToken,
} from './core';

/**
 * Authenticates an admin via Google ID token directly against the Go backend (`POST /v1/auth/admin-google`).
 * Stores the returned session JWT so Next.js `proxy.ts` and browser Go calls stay authenticated.
 */
export async function adminGoogleLoginAction(idToken: string): Promise<{
  success?: boolean;
  error?: string;
}> {
  const res = await goFetch<{
    success: boolean;
    token?: string;
    role?: string;
    username?: string;
    email?: string;
  }>('/v1/auth/admin-google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) {
    return { error: res.error || 'Authentication failed. Please try again.' };
  }

  if (!res.data.token) {
    return { error: 'Session token missing from auth server response.' };
  }

  if (typeof window !== 'undefined') {
    setBrowserSessionToken(res.data.token);
  }

  return { success: true };
}

export async function loginAction(_values: any) {
  return {
    error: 'Password login has been retired. Please sign in with Google.',
  };
}

export async function logoutAction() {
  await goFetch<{ success: boolean }>('/v1/auth/logout', { method: 'POST' });
  if (typeof window !== 'undefined') {
    clearBrowserSessionToken();
  } else {
    try {
      const { cookies } = await import('next/headers');
      const store = await cookies();
      store.delete('session');
    } catch {
      // Ignore outside request context
    }
  }
  return { success: true };
}
