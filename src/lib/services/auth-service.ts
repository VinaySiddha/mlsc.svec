import crypto from 'crypto';
import { SignJWT } from 'jose';

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface EnvPanelCredential {
  username: string;
  password: string;
  domain: string;
}

function loadEnvPanelCredentials(): EnvPanelCredential[] {
  const raw = process.env.PANEL_CREDENTIALS_JSON;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is EnvPanelCredential =>
        item &&
        typeof item.username === 'string' &&
        typeof item.password === 'string' &&
        typeof item.domain === 'string' &&
        item.username.length > 0 &&
        item.password.length >= 12
    );
  } catch {
    console.warn('Invalid PANEL_CREDENTIALS_JSON format; ignoring env panel credentials.');
    return [];
  }
}

export class AuthService {
  static checkRequiredSecrets() {
    const secretsToCheck = [
      { name: 'JWT_SECRET', value: process.env.JWT_SECRET },
      { name: 'GOOGLE_API_KEY', value: process.env.GOOGLE_API_KEY },
      { name: 'GMAIL_USER', value: process.env.GMAIL_USER },
      { name: 'GMAIL_APP_PASSWORD', value: process.env.GMAIL_APP_PASSWORD },
    ];

    for (const secret of secretsToCheck) {
      if (!secret.value) {
        return { name: secret.name, isMissing: true };
      }
    }
    return { isMissing: false };
  }

  /**
   * Password-based fallback login is disabled unless explicitly configured via
   * environment variables (no hardcoded credentials in source code).
   * Primary admin login is Google OAuth via adminGoogleLoginAction.
   */
  static authenticateUser(username: string, password: string) {
    const envAdminUsername = process.env.SUPER_ADMIN_USERNAME;
    const envAdminPassword = process.env.SUPER_ADMIN_PASSWORD;
    const envAdminEmail = process.env.SUPER_ADMIN_EMAIL || '';

    if (
      envAdminUsername &&
      envAdminPassword &&
      safeEqual(username, envAdminUsername) &&
      safeEqual(password, envAdminPassword)
    ) {
      return { role: 'admin', username: envAdminUsername, email: envAdminEmail };
    }

    const panelCredentials = loadEnvPanelCredentials();
    const panel = panelCredentials.find(
      (p) => safeEqual(username, p.username) && safeEqual(password, p.password)
    );
    if (panel) {
      return {
        role: 'panel',
        domain: panel.domain,
        username: panel.username,
        email: `${panel.username}@mlsc.svec`,
      };
    }

    return null;
  }

  static async generateToken(payload: { role: string; domain?: string; username: string; email?: string }) {
    const JWT_SECRET = process.env.JWT_SECRET;
    if (!JWT_SECRET) {
      throw new Error('JWT_SECRET is not configured.');
    }
    const secret = new TextEncoder().encode(JWT_SECRET);
    const token = await new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime('1d')
      .sign(secret);
    return token;
  }

  static async verifyToken(token: string) {
    const JWT_SECRET = process.env.JWT_SECRET;
    if (!JWT_SECRET) return null;
    const secret = new TextEncoder().encode(JWT_SECRET);
    try {
      const { jwtVerify } = await import('jose');
      const { payload } = await jwtVerify(token, secret);
      return payload as { role?: string; domain?: string; username?: string; email?: string; name?: string };
    } catch {
      return null;
    }
  }

  static async getSessionUser() {
    try {
      const { cookies } = await import('next/headers');
      const cookieStore = await cookies();
      const sessionToken = cookieStore.get('session')?.value;
      if (!sessionToken) return null;
      return await this.verifyToken(sessionToken);
    } catch {
      return null;
    }
  }
}
