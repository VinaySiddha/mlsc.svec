import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';

export interface VerifiedSession {
  uid?: string;
  role?: string;
  domain?: string;
  username?: string;
  email?: string;
  name?: string;
}

/**
 * Verifies the `session` JWT cookie issued by the Go backend (`/v1/auth/admin-google`).
 * Replaces the legacy `AuthService` helper for remaining Next.js route handlers.
 */
export async function getVerifiedSession(): Promise<VerifiedSession | null> {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) return null;
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('session')?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, new TextEncoder().encode(jwtSecret));
    return payload as VerifiedSession;
  } catch {
    return null;
  }
}
