import { NextRequest, NextResponse } from 'next/server';
import { getAdminFirestore } from '@/lib/firebase-admin';
import { db as clientDb } from '@/lib/firebase';
import { collection, doc as fsDoc, getDoc, getDocs, orderBy as fsOrderBy, query as fsQuery } from 'firebase/firestore';
import { getVerifiedSession } from '@/lib/session';
import { ROLES } from '@/lib/roles';
import { getGoApiUrl, isGoApiEnabled } from '@/lib/go-api';
import {
  buildEventRegistrationsWorkbook,
  buildEventRegistrationsCsv,
  getExportFilename,
  type ExportRegistrationRow,
} from '@/lib/excel/event-registrations-xlsx';

const EVENT_ADMIN_ROLES = new Set<string>([ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EVENT_ADMIN]);

function toIso(val: any): string | undefined {
  if (!val) return undefined;
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  if (typeof val?.seconds === 'number') return new Date(val.seconds * 1000).toISOString();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function isAuthCredentialError(err: any): boolean {
  const code = err?.code;
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 16 ||
    code === 'unauthenticated' ||
    msg.includes('unauthenticated') ||
    msg.includes('invalid_grant') ||
    msg.includes('invalid jwt') ||
    msg.includes('invalid authentication credentials')
  );
}

async function fetchEventAndRows(id: string): Promise<{
  notFound?: boolean;
  eventMeta?: { id: string; title: string; category: string; date?: string; time: string; venue: string };
  rows?: ExportRegistrationRow[];
}> {
  try {
    const db = getAdminFirestore();
    const eventDoc = await db.collection('events').doc(id).get();
    if (!eventDoc.exists) return { notFound: true };

    const ev = eventDoc.data() || {};
    const regSnap = await eventDoc.ref.collection('registrations').orderBy('registeredAt', 'desc').get();

    return {
      eventMeta: {
        id: eventDoc.id,
        title: String(ev.title || 'Event'),
        category: String(ev.category || 'Workshop'),
        date: toIso(ev.date),
        time: String(ev.time || ''),
        venue: String(ev.venue || ''),
      },
      rows: regSnap.docs.map((doc) => {
        const d = doc.data() || {};
        return {
          id: doc.id,
          name: d.name,
          rollNo: d.rollNo,
          email: d.email,
          phone: d.phone,
          branch: d.branch,
          yearOfStudy: d.yearOfStudy,
          checkedIn: Boolean(d.checkedIn),
          checkedInAt: toIso(d.checkedInAt),
          registeredAt: toIso(d.registeredAt),
        };
      }),
    };
  } catch (err) {
    if (!isAuthCredentialError(err)) throw err;
    console.warn('[export/route] Firebase Admin credentials invalid/revoked; falling back to client Firestore SDK.');

    const eventDoc = await getDoc(fsDoc(clientDb, 'events', id));
    if (!eventDoc.exists()) return { notFound: true };

    const ev = eventDoc.data() || {};
    const regSnap = await getDocs(
      fsQuery(collection(clientDb, 'events', id, 'registrations'), fsOrderBy('registeredAt', 'desc'))
    );

    return {
      eventMeta: {
        id: eventDoc.id,
        title: String(ev.title || 'Event'),
        category: String(ev.category || 'Workshop'),
        date: toIso(ev.date),
        time: String(ev.time || ''),
        venue: String(ev.venue || ''),
      },
      rows: regSnap.docs.map((doc) => {
        const d = doc.data() || {};
        return {
          id: doc.id,
          name: d.name,
          rollNo: d.rollNo,
          email: d.email,
          phone: d.phone,
          branch: d.branch,
          yearOfStudy: d.yearOfStudy,
          checkedIn: Boolean(d.checkedIn),
          checkedInAt: toIso(d.checkedInAt),
          registeredAt: toIso(d.registeredAt),
        };
      }),
    };
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getVerifiedSession();
  if (!session || !session.role) {
    return NextResponse.json({ error: 'Unauthorized: Admin session required.' }, { status: 401 });
  }
  if (!EVENT_ADMIN_ROLES.has(session.role)) {
    return NextResponse.json({ error: 'Forbidden: Event admin role required.' }, { status: 403 });
  }

  const { id } = await context.params;
  if (!id || id.includes('/') || id.includes('..')) {
    return NextResponse.json({ error: 'Invalid event ID.' }, { status: 400 });
  }

  const format = (req.nextUrl.searchParams.get('format') || 'xlsx').toLowerCase();
  if (format !== 'xlsx' && format !== 'csv') {
    return NextResponse.json({ error: 'Unsupported format. Use xlsx or csv.' }, { status: 400 });
  }

  // Proxy directly to Go backend when GO_API_URL is configured
  if (isGoApiEnabled()) {
    try {
      const goUrl = getGoApiUrl()!;
      const upstream = await fetch(
        `${goUrl}/v1/admin/events/${encodeURIComponent(id)}/export?format=${encodeURIComponent(format)}`,
        {
          headers: { Cookie: req.headers.get('cookie') || '' },
          cache: 'no-store',
          signal: AbortSignal.timeout(20_000),
        }
      );
      if (upstream.ok) {
        const buf = await upstream.arrayBuffer();
        return new NextResponse(new Uint8Array(buf), {
          status: 200,
          headers: {
            'Content-Type':
              upstream.headers.get('content-type') ||
              (format === 'csv'
                ? 'text/csv; charset=utf-8'
                : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
            'Content-Disposition':
              upstream.headers.get('content-disposition') ||
              `attachment; filename="event-registrations.${format}"`,
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
      if (upstream.status === 401 || upstream.status === 403 || upstream.status === 404) {
        const body = await upstream.json().catch(() => ({ error: 'Export rejected.' }));
        return NextResponse.json(body, { status: upstream.status });
      }
    } catch (err) {
      console.warn('[export/route] Go API unavailable, falling back to local export:', err);
    }
  }

  try {
    const result = await fetchEventAndRows(id);
    if (result.notFound || !result.eventMeta || !result.rows) {
      return NextResponse.json({ error: 'Event not found.' }, { status: 404 });
    }

    const { eventMeta, rows } = result;

    if (format === 'csv') {
      const csv = buildEventRegistrationsCsv(rows);
      const filename = getExportFilename(eventMeta.title, 'csv');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    const workbook = await buildEventRegistrationsWorkbook(eventMeta, rows);
    const buffer = await workbook.xlsx.writeBuffer();
    const filename = getExportFilename(eventMeta.title, 'xlsx');

    return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err: any) {
    console.error('Error exporting event registrations:', err);
    return NextResponse.json({ error: 'Failed to export registrations.' }, { status: 500 });
  }
}
