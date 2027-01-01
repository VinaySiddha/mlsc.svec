import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const FETCH_TIMEOUT_MS = 8000;

// Allowlist matching next.config.mjs remotePatterns (plus Google Drive redirect host)
const ALLOWED_HOST_SUFFIXES = [
  'drive.google.com',
  'googleusercontent.com',
  'firebasestorage.googleapis.com',
  'storage.googleapis.com',
  'images.unsplash.com',
  'placehold.co',
  'gratisography.com',
  'sves.org.in',
  '1drv.ms',
  'ibb.co',
  'i.ibb.co',
  'ui-avatars.com',
];

function isAllowedImageUrl(rawUrl: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:') return null;

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host)
  ) {
    return null;
  }

  const allowed = ALLOWED_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
  return allowed ? parsed : null;
}

export async function GET(req: NextRequest) {
  const ip = getClientIp(req);
  const rate = checkRateLimit(`image:${ip}`, 120, 60_000);
  if (!rate.allowed) {
    return new NextResponse('Too many requests', {
      status: 429,
      headers: { 'Retry-After': String(rate.retryAfterSec) },
    });
  }

  const { searchParams } = new URL(req.url);
  const imageUrl = searchParams.get('url');

  if (!imageUrl) {
    return new NextResponse('Image URL is required', { status: 400 });
  }

  const validatedUrl = isAllowedImageUrl(imageUrl);
  if (!validatedUrl) {
    return new NextResponse('Image URL is not allowed', { status: 403 });
  }

  try {
    const response = await fetch(validatedUrl.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MLSCHubImageProxy/1.0)',
        'Referrer-Policy': 'no-referrer',
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      redirect: 'follow',
    });

    // Re-validate final URL after redirects to prevent open-redirect SSRF
    if (response.url && !isAllowedImageUrl(response.url)) {
      return new NextResponse('Redirected image URL is not allowed', { status: 403 });
    }

    if (!response.ok) {
      return new NextResponse('Failed to fetch image', { status: response.status });
    }

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().startsWith('image/')) {
      return new NextResponse('Upstream response is not an image', { status: 415 });
    }

    const contentLengthHeader = response.headers.get('content-length');
    if (contentLengthHeader) {
      const length = parseInt(contentLengthHeader, 10);
      if (Number.isFinite(length) && length > MAX_IMAGE_BYTES) {
        return new NextResponse('Image exceeds maximum allowed size', { status: 413 });
      }
    }

    if (!response.body) {
      return new NextResponse('Empty image response', { status: 502 });
    }

    // Stream response directly instead of buffering full arrayBuffer in memory
    return new NextResponse(response.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=604800, s-maxage=2592000, immutable',
        'Vary': 'Accept',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Error proxying image:', error instanceof Error ? error.message : error);
    return new NextResponse('Failed to proxy image', { status: 502 });
  }
}
