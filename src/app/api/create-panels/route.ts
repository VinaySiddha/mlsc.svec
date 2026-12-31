import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getAuth } from 'firebase-admin/auth';
import { getAdminFirestore, getAdminApp } from '@/lib/firebase-admin';
import { AuthService } from '@/lib/services/auth-service';
import { ROLES } from '@/lib/roles';

const ALLOWED_CREATOR_ROLES = new Set<string>([ROLES.SUPER_ADMIN, ROLES.ADMIN]);

export async function GET() {
  return NextResponse.json(
    { success: false, error: 'Method not allowed. Use POST with an admin session.' },
    { status: 405 }
  );
}

export async function POST() {
  try {
    const sessionUser = await AuthService.getSessionUser();
    if (!sessionUser || !sessionUser.role || !ALLOWED_CREATOR_ROLES.has(sessionUser.role)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin session required.' },
        { status: sessionUser ? 403 : 401 }
      );
    }

    const auth = getAuth(getAdminApp());
    const db = getAdminFirestore();

    const DOMAINS = [
      { id: 'gen_ai', label: 'Generative AI' },
      { id: 'ds_ml', label: 'Data Science & ML' },
      { id: 'azure', label: 'Azure Cloud' },
      { id: 'web_app', label: 'Web & App Dev' },
      { id: 'event_management', label: 'Event Management' },
      { id: 'public_relations', label: 'Public Relations' },
      { id: 'media_marketing', label: 'Media & Marketing' },
      { id: 'creativity', label: 'Creativity' },
    ];

    const results = [];

    for (const domain of DOMAINS) {
      const email = `panel_${domain.id}@mlscsvec.com`;
      const displayName = `${domain.label} Panel`;
      let generatedPassword: string | undefined;

      let userRecord;
      try {
        userRecord = await auth.getUserByEmail(email);
      } catch (e: any) {
        if (e.code === 'auth/user-not-found') {
          // Cryptographically random password instead of a hardcoded default
          generatedPassword = crypto.randomBytes(24).toString('base64url');
          userRecord = await auth.createUser({
            email,
            password: generatedPassword,
            displayName,
          });
        } else {
          throw e;
        }
      }

      await db.collection('users').doc(userRecord.uid).set({
        displayName,
        email,
        photoURL: '',
        username: `panel_${domain.id}`,
        role: 'panel',
        domain: domain.id,
        bio: `${domain.label} Review Panel`,
        disabled: false,
        createdAt: new Date().toISOString(),
      }, { merge: true });

      results.push({
        email,
        uid: userRecord.uid,
        domain: domain.id,
        created: Boolean(generatedPassword),
        ...(generatedPassword ? { oneTimePassword: generatedPassword } : {}),
      });
    }

    return NextResponse.json(
      { success: true, created: results },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    console.error('Error in create-panels:', err);
    return NextResponse.json({ success: false, error: 'Failed to provision panel accounts.' }, { status: 500 });
  }
}
