import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import { HeavyStorage } from '@/lib/new-storage/storage';
import { AuthService } from '@/lib/services/auth-service';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf']);
const ALLOWED_FOLDERS = new Set(['general', 'resumes', 'events', 'team', 'gallery', 'hero', 'blog', 'projects']);

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await AuthService.getSessionUser();
    if (!sessionUser || !sessionUser.role || sessionUser.role === 'view_only') {
      return NextResponse.json(
        { error: 'Unauthorized: Valid session required to upload files.' },
        { status: sessionUser ? 403 : 401 }
      );
    }

    const ip = getClientIp(req);
    const rate = checkRateLimit(`upload:${sessionUser.email || sessionUser.username || ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many uploads. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = String(formData.get('folder') || 'general').trim().toLowerCase();

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    if (!ALLOWED_FOLDERS.has(rawFolder)) {
      return NextResponse.json({ error: 'Invalid upload folder.' }, { status: 400 });
    }

    if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: `File size must be between 1 byte and ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB.` },
        { status: 400 }
      );
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.type) || !ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Allowed: JPEG, PNG, WebP, GIF, PDF.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const publicUrl = await HeavyStorage.upload(buffer, path.basename(file.name), file.type, rawFolder);

    return NextResponse.json({ success: true, url: publicUrl });
  } catch (error: any) {
    console.error('Storage upload failed:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
