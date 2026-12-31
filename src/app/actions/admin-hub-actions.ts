'use server';

import { getAdminFirestore } from '@/lib/firebase-admin';
import { db as clientDb } from '@/lib/firebase';
import {
  collection,
  doc as fsDoc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit as fsLimit,
  orderBy as fsOrderBy,
  query as fsQuery,
  where as fsWhere,
} from 'firebase/firestore';
import { AuthService } from '@/lib/services/auth-service';
import { ROLES } from '@/lib/roles';

const EVENT_ADMIN_ROLES = new Set<string>([ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EVENT_ADMIN]);
const FULL_ADMIN_ROLES = new Set<string>([ROLES.SUPER_ADMIN, ROLES.ADMIN]);

function toIsoString(val: any): string {
  if (!val) return new Date(0).toISOString();
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  if (typeof val?.seconds === 'number') return new Date(val.seconds * 1000).toISOString();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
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

export interface EventWithStats {
  id: string;
  title: string;
  category: string;
  date: string;
  time: string;
  venue: string;
  bannerImage?: string;
  listImage?: string;
  registrationOpen: boolean;
  registrationLimit: number;
  registrationFee: number;
  registrationCount: number;
  checkedInCount: number;
}

function mapEventStats(
  id: string,
  data: Record<string, any>,
  registrationCount: number,
  checkedInCount: number
): EventWithStats {
  return {
    id,
    title: String(data.title || 'Untitled Event'),
    category: String(data.category || 'Workshop'),
    date: toIsoString(data.date),
    time: String(data.time || ''),
    venue: String(data.venue || ''),
    bannerImage: typeof data.bannerImage === 'string' ? data.bannerImage : undefined,
    listImage: typeof data.listImage === 'string' ? data.listImage : undefined,
    registrationOpen: Boolean(data.registrationOpen),
    registrationLimit: Number(data.registrationLimit || 0),
    registrationFee: Number(data.registrationFee || 0),
    registrationCount,
    checkedInCount,
  };
}

export async function getEventsWithStats(): Promise<{
  events: EventWithStats[];
  error?: string;
}> {
  const session = await AuthService.getSessionUser();
  if (!session?.role || !EVENT_ADMIN_ROLES.has(session.role)) {
    return { events: [], error: 'Unauthorized: Event admin session required.' };
  }

  try {
    const db = getAdminFirestore();
    const snap = await db.collection('events').orderBy('date', 'desc').get();

    const events = await Promise.all(
      snap.docs.map(async (doc) => {
        const data = doc.data() || {};
        const regRef = doc.ref.collection('registrations');

        let registrationCount = 0;
        let checkedInCount = 0;
        try {
          const [totalSnap, checkedSnap] = await Promise.all([
            regRef.count().get(),
            regRef.where('checkedIn', '==', true).count().get(),
          ]);
          registrationCount = totalSnap.data().count;
          checkedInCount = checkedSnap.data().count;
        } catch {
          const allRegs = await regRef.get();
          registrationCount = allRegs.size;
          checkedInCount = allRegs.docs.filter((r) => Boolean(r.data()?.checkedIn)).length;
        }

        return mapEventStats(doc.id, data, registrationCount, checkedInCount);
      })
    );

    return { events };
  } catch (err: any) {
    if (isAuthCredentialError(err)) {
      console.warn(
        '[getEventsWithStats] Firebase Admin credentials invalid/revoked; falling back to client Firestore SDK. Rotate service-account.json to restore Admin SDK access.'
      );
      try {
        const q = fsQuery(collection(clientDb, 'events'), fsOrderBy('date', 'desc'));
        const snap = await getDocs(q);
        const events = await Promise.all(
          snap.docs.map(async (doc) => {
            const data = doc.data() || {};
            const regCol = collection(clientDb, 'events', doc.id, 'registrations');
            let registrationCount = 0;
            let checkedInCount = 0;
            try {
              const [totalSnap, checkedSnap] = await Promise.all([
                getCountFromServer(regCol),
                getCountFromServer(fsQuery(regCol, fsWhere('checkedIn', '==', true))),
              ]);
              registrationCount = totalSnap.data().count;
              checkedInCount = checkedSnap.data().count;
            } catch {
              const allRegs = await getDocs(regCol);
              registrationCount = allRegs.size;
              checkedInCount = allRegs.docs.filter((r) => Boolean(r.data()?.checkedIn)).length;
            }
            return mapEventStats(doc.id, data, registrationCount, checkedInCount);
          })
        );
        return { events };
      } catch (fallbackErr: any) {
        console.error('Fallback events fetch failed:', fallbackErr);
        return { events: [], error: fallbackErr?.message || 'Failed to load events.' };
      }
    }

    console.error('Failed to fetch events with stats:', err);
    return { events: [], error: err?.message || 'Failed to load events.' };
  }
}

export interface CommandPaletteData {
  events: { id: string; title: string; category: string; date: string }[];
  users: { id: string; name: string; email: string; role: string; rollNo?: string }[];
}

export async function getCommandPaletteData(): Promise<CommandPaletteData> {
  const session = await AuthService.getSessionUser();
  if (!session?.role) {
    return { events: [], users: [] };
  }

  const result: CommandPaletteData = { events: [], users: [] };

  try {
    const db = getAdminFirestore();

    if (EVENT_ADMIN_ROLES.has(session.role)) {
      const evSnap = await db.collection('events').orderBy('date', 'desc').limit(30).get();
      result.events = evSnap.docs.map((d) => {
        const data = d.data() || {};
        return {
          id: d.id,
          title: String(data.title || 'Untitled Event'),
          category: String(data.category || 'Event'),
          date: toIsoString(data.date),
        };
      });
    }

    if (FULL_ADMIN_ROLES.has(session.role)) {
      const uSnap = await db.collection('users').limit(50).get();
      result.users = uSnap.docs.map((d) => {
        const data = d.data() || {};
        return {
          id: d.id,
          name: String(data.displayName || data.username || data.email || 'User'),
          email: String(data.email || ''),
          role: String(data.role || 'user'),
          rollNo: typeof data.rollNo === 'string' ? data.rollNo : undefined,
        };
      });
    }

    return result;
  } catch (err) {
    if (isAuthCredentialError(err)) {
      try {
        if (EVENT_ADMIN_ROLES.has(session.role)) {
          const evSnap = await getDocs(
            fsQuery(collection(clientDb, 'events'), fsOrderBy('date', 'desc'), fsLimit(30))
          );
          result.events = evSnap.docs.map((d) => {
            const data = d.data() || {};
            return {
              id: d.id,
              title: String(data.title || 'Untitled Event'),
              category: String(data.category || 'Event'),
              date: toIsoString(data.date),
            };
          });
        }
        if (FULL_ADMIN_ROLES.has(session.role)) {
          const uSnap = await getDocs(fsQuery(collection(clientDb, 'users'), fsLimit(50)));
          result.users = uSnap.docs.map((d) => {
            const data = d.data() || {};
            return {
              id: d.id,
              name: String(data.displayName || data.username || data.email || 'User'),
              email: String(data.email || ''),
              role: String(data.role || 'user'),
              rollNo: typeof data.rollNo === 'string' ? data.rollNo : undefined,
            };
          });
        }
        return result;
      } catch {
        return result;
      }
    }
    console.warn('Command palette fetch skipped:', err);
    return { events: [], users: [] };
  }
}

export interface UserEventHistoryItem {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  eventCategory: string;
  registrationId: string;
  registeredAt: string;
  checkedIn: boolean;
  checkedInAt?: string;
}

export interface AdminUserDetailResult {
  found: boolean;
  isGuest: boolean;
  user: {
    uid: string;
    displayName: string;
    username: string;
    email: string;
    photoURL: string;
    role: string;
    domain: string | null;
    phone: string;
    rollNo: string;
    branch: string;
    yearOfStudy: string;
    bio: string;
    disabled: boolean;
    createdAt: string;
  } | null;
  eventHistory: UserEventHistoryItem[];
  error?: string;
}

async function getAdminUserProfileViaClient(decoded: string): Promise<AdminUserDetailResult> {
  let userData: Record<string, any> | null = null;
  let userId = '';

  if (decoded.includes('@')) {
    const byEmail = await getDocs(
      fsQuery(collection(clientDb, 'users'), fsWhere('email', '==', decoded), fsLimit(1))
    );
    if (!byEmail.empty) {
      userId = byEmail.docs[0].id;
      userData = byEmail.docs[0].data() || {};
    }
  } else {
    const direct = await getDoc(fsDoc(clientDb, 'users', decoded));
    if (direct.exists()) {
      userId = direct.id;
      userData = direct.data() || {};
    }
  }

  const targetEmail = (userData?.email || (decoded.includes('@') ? decoded : '')).toLowerCase();
  const targetUid = userId || (decoded.includes('@') ? '' : decoded);

  const eventsSnap = await getDocs(fsQuery(collection(clientDb, 'events'), fsOrderBy('date', 'desc')));
  const eventHistory: UserEventHistoryItem[] = [];
  let guestFallback: any = null;

  await Promise.all(
    eventsSnap.docs.map(async (evDoc) => {
      const evData = evDoc.data() || {};
      const regCol = collection(clientDb, 'events', evDoc.id, 'registrations');
      const matchedDocs: any[] = [];

      if (targetEmail) {
        const emailSnap = await getDocs(
          fsQuery(regCol, fsWhere('email', '==', userData?.email || decoded))
        );
        matchedDocs.push(...emailSnap.docs);
      }
      if (targetUid && matchedDocs.length === 0) {
        const uidSnap = await getDocs(fsQuery(regCol, fsWhere('userId', '==', targetUid)));
        matchedDocs.push(...uidSnap.docs);
      }

      const seen = new Set<string>();
      for (const r of matchedDocs) {
        if (seen.has(r.id)) continue;
        seen.add(r.id);
        const rd = r.data() || {};
        if (!guestFallback) guestFallback = rd;
        eventHistory.push({
          eventId: evDoc.id,
          eventTitle: String(evData.title || 'Untitled Event'),
          eventDate: toIsoString(evData.date),
          eventCategory: String(evData.category || 'Workshop'),
          registrationId: r.id,
          registeredAt: toIsoString(rd.registeredAt),
          checkedIn: Boolean(rd.checkedIn),
          checkedInAt: rd.checkedInAt ? toIsoString(rd.checkedInAt) : undefined,
        });
      }
    })
  );

  eventHistory.sort((a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime());

  if (!userData && !guestFallback) {
    return { found: false, isGuest: false, user: null, eventHistory: [] };
  }

  const isGuest = !userData;
  const source = userData || guestFallback;

  return {
    found: true,
    isGuest,
    user: {
      uid: targetUid || decoded,
      displayName: String(source.displayName || source.name || source.email || 'Attendee'),
      username: String(userData?.username || ''),
      email: String(source.email || targetEmail || ''),
      photoURL: String(userData?.photoURL || ''),
      role: String(userData?.role || 'guest'),
      domain: typeof userData?.domain === 'string' ? userData.domain : null,
      phone: String(source.phone || guestFallback?.phone || ''),
      rollNo: String(userData?.rollNo || guestFallback?.rollNo || ''),
      branch: String(userData?.branch || guestFallback?.branch || ''),
      yearOfStudy: String(userData?.yearOfStudy || guestFallback?.yearOfStudy || ''),
      bio: String(userData?.bio || ''),
      disabled: Boolean(userData?.disabled),
      createdAt: toIsoString(userData?.createdAt || guestFallback?.registeredAt),
    },
    eventHistory,
  };
}

export async function getAdminUserProfile(identifier: string): Promise<AdminUserDetailResult> {
  const session = await AuthService.getSessionUser();
  if (!session?.role || !EVENT_ADMIN_ROLES.has(session.role)) {
    return { found: false, isGuest: false, user: null, eventHistory: [], error: 'Unauthorized' };
  }

  const decoded = decodeURIComponent(identifier || '').trim();
  if (!decoded) {
    return { found: false, isGuest: false, user: null, eventHistory: [], error: 'Invalid user identifier' };
  }

  try {
    const db = getAdminFirestore();
    let userDoc: FirebaseFirestore.DocumentSnapshot | null = null;

    if (decoded.includes('@')) {
      const byEmail = await db.collection('users').where('email', '==', decoded).limit(1).get();
      if (!byEmail.empty) userDoc = byEmail.docs[0];
    } else {
      const direct = await db.collection('users').doc(decoded).get();
      if (direct.exists) userDoc = direct;
    }

    const userData = userDoc?.data() || null;
    const targetEmail = (userData?.email || (decoded.includes('@') ? decoded : '')).toLowerCase();
    const targetUid = userDoc?.id || (decoded.includes('@') ? '' : decoded);

    const eventsSnap = await db.collection('events').orderBy('date', 'desc').get();
    const eventHistory: UserEventHistoryItem[] = [];
    let guestFallback: any = null;

    await Promise.all(
      eventsSnap.docs.map(async (evDoc) => {
        const evData = evDoc.data() || {};
        const regCol = evDoc.ref.collection('registrations');
        let matchedDocs: FirebaseFirestore.QueryDocumentSnapshot[] = [];

        if (targetEmail) {
          const emailSnap = await regCol.where('email', '==', userData?.email || decoded).get();
          matchedDocs.push(...emailSnap.docs);
        }
        if (targetUid && matchedDocs.length === 0) {
          const uidSnap = await regCol.where('userId', '==', targetUid).get();
          matchedDocs.push(...uidSnap.docs);
        }

        const seen = new Set<string>();
        for (const r of matchedDocs) {
          if (seen.has(r.id)) continue;
          seen.add(r.id);
          const rd = r.data() || {};
          if (!guestFallback) guestFallback = rd;
          eventHistory.push({
            eventId: evDoc.id,
            eventTitle: String(evData.title || 'Untitled Event'),
            eventDate: toIsoString(evData.date),
            eventCategory: String(evData.category || 'Workshop'),
            registrationId: r.id,
            registeredAt: toIsoString(rd.registeredAt),
            checkedIn: Boolean(rd.checkedIn),
            checkedInAt: rd.checkedInAt ? toIsoString(rd.checkedInAt) : undefined,
          });
        }
      })
    );

    eventHistory.sort((a, b) => new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime());

    if (!userData && !guestFallback) {
      return { found: false, isGuest: false, user: null, eventHistory: [] };
    }

    const isGuest = !userData;
    const source = userData || guestFallback;

    return {
      found: true,
      isGuest,
      user: {
        uid: targetUid || decoded,
        displayName: String(source.displayName || source.name || source.email || 'Attendee'),
        username: String(userData?.username || ''),
        email: String(source.email || targetEmail || ''),
        photoURL: String(userData?.photoURL || ''),
        role: String(userData?.role || 'guest'),
        domain: typeof userData?.domain === 'string' ? userData.domain : null,
        phone: String(source.phone || guestFallback?.phone || ''),
        rollNo: String(userData?.rollNo || guestFallback?.rollNo || ''),
        branch: String(userData?.branch || guestFallback?.branch || ''),
        yearOfStudy: String(userData?.yearOfStudy || guestFallback?.yearOfStudy || ''),
        bio: String(userData?.bio || ''),
        disabled: Boolean(userData?.disabled),
        createdAt: toIsoString(userData?.createdAt || guestFallback?.registeredAt),
      },
      eventHistory,
    };
  } catch (err: any) {
    if (isAuthCredentialError(err)) {
      console.warn(
        '[getAdminUserProfile] Firebase Admin credentials invalid/revoked; falling back to client Firestore SDK.'
      );
      try {
        return await getAdminUserProfileViaClient(decoded);
      } catch (fallbackErr: any) {
        return {
          found: false,
          isGuest: false,
          user: null,
          eventHistory: [],
          error: fallbackErr?.message || 'Failed to load profile',
        };
      }
    }
    console.error('Failed to load admin user profile:', err);
    return {
      found: false,
      isGuest: false,
      user: null,
      eventHistory: [],
      error: err?.message || 'Failed to load profile',
    };
  }
}
