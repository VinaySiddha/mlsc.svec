import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

function readJwtSecret(): string | undefined {
  let raw = process.env.JWT_SECRET?.trim() || '';
  while (raw.length >= 2) {
    if (
      (raw.startsWith('"') && raw.endsWith('"')) ||
      (raw.startsWith("'") && raw.endsWith("'"))
    ) {
      raw = raw.slice(1, -1).trim();
      continue;
    }
    break;
  }
  return raw || undefined;
}

const JWT_SECRET = readJwtSecret();

async function verifyToken(token: string) {
  if (!JWT_SECRET) {
    console.warn('[proxy] JWT_SECRET is not configured; treating token as invalid.');
    return null;
  }
  const secret = new TextEncoder().encode(JWT_SECRET);
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload;
  } catch (error: any) {
    console.warn('[proxy] session JWT rejected:', error?.code || error?.message || 'invalid');
    return null;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const sessionToken = req.cookies.get("session")?.value;

  if (pathname.startsWith("/admin")) {
    if (!sessionToken) {
      console.warn('[proxy] missing session cookie for', pathname);
      return NextResponse.redirect(new URL("/login", req.url));
    }

    const payload = await verifyToken(sessionToken);

    if (!payload) {
      // Clear invalid cookie and redirect
      const response = NextResponse.redirect(new URL("/login", req.url));
      response.cookies.delete("session");
      return response;
    }

    // Strip any client-supplied auth headers before setting verified JWT claims
    const requestHeaders = new Headers(req.headers);
    requestHeaders.delete("X-User-Role");
    requestHeaders.delete("X-User-Username");
    requestHeaders.delete("X-User-Email");
    requestHeaders.delete("X-Panel-Domain");

    if (payload.role) requestHeaders.set("X-User-Role", payload.role as string);
    if (payload.username)
      requestHeaders.set("X-User-Username", payload.username as string);
    if (payload.email)
      requestHeaders.set("X-User-Email", payload.email as string);
    if (payload.domain)
      requestHeaders.set("X-Panel-Domain", payload.domain as string);

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  if (pathname === "/login") {
    if (sessionToken) {
      const payload = await verifyToken(sessionToken);
      if (payload) {
        const url = req.nextUrl.clone()
        url.pathname = '/admin'
        url.search = '' // Clear query params
        return NextResponse.rewrite(url);
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};
