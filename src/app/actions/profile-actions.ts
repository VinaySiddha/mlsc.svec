'use server';

import { getAdminFirestore } from '@/lib/firebase-admin';
import { db as clientDb } from '@/lib/firebase';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';

export type ProfileEventStatus = 'attended' | 'upcoming' | 'missed' | 'registered';

export interface ProfileEventItem {
  eventId: string;
  eventTitle: string;
  category: string;
  eventDate: string;
  eventTime: string;
  venue: string;
  bannerImage?: string;
  registeredAt: string;
  checkedIn: boolean;
  checkedInAt?: string;
  isUpcoming: boolean;
  status: ProfileEventStatus;
}

export interface ProfileCategoryStat {
  name: string;
  count: number;
  attended: number;
}

export interface ProfileActivityResult {
  events: ProfileEventItem[];
  stats: {
    totalRegistered: number;
    attended: number;
    upcoming: number;
    missed: number;
    attendanceRate: number;
    categoriesCount: number;
  };
  categoryBreakdown: ProfileCategoryStat[];
  source: 'admin' | 'fallback';
}

function toIsoString(val: any): string {
  if (!val) return '';
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  if (typeof val?.seconds === 'number') return new Date(val.seconds * 1000).toISOString();
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : d.toISOString();
}

function computeStatus(eventDateIso: string, checkedIn: boolean): { isUpcoming: boolean; status: ProfileEventStatus } {
  if (checkedIn) {
    return { isUpcoming: false, status: 'attended' };
  }
  const d = new Date(eventDateIso);
  if (Number.isNaN(d.getTime())) {
    return { isUpcoming: false, status: 'registered' };
  }
  const now = new Date();
  // Consider event upcoming through end of its calendar day
  const endOfEventDay = new Date(d);
  endOfEventDay.setHours(23, 59, 59, 999);
  if (endOfEventDay >= now) {
    return { isUpcoming: true, status: 'upcoming' };
  }
  return { isUpcoming: false, status: 'missed' };
}

function buildActivityResult(events: ProfileEventItem[], source: 'admin' | 'fallback'): ProfileActivityResult {
  events.sort((a, b) => {
    const ta = new Date(a.eventDate || a.registeredAt).getTime() || 0;
    const tb = new Date(b.eventDate || b.registeredAt).getTime() || 0;
    return tb - ta;
  });

  const attended = events.filter((e) => e.checkedIn).length;
  const upcoming = events.filter((e) => e.status === 'upcoming').length;
  const missed = events.filter((e) => e.status === 'missed').length;
  const pastCount = attended + missed;
  const attendanceRate = pastCount > 0 ? Math.round((attended / pastCount) * 100) : attended > 0 ? 100 : 0;

  const catMap = new Map<string, { count: number; attended: number }>();
  for (const ev of events) {
    const key = ev.category || 'Event';
    const current = catMap.get(key) || { count: 0, attended: 0 };
    current.count += 1;
    if (ev.checkedIn) current.attended += 1;
    catMap.set(key, current);
  }

  const categoryBreakdown: ProfileCategoryStat[] = Array.from(catMap.entries())
    .map(([name, vals]) => ({ name, count: vals.count, attended: vals.attended }))
    .sort((a, b) => b.count - a.count);

  return {
    events,
    stats: {
      totalRegistered: events.length,
      attended,
      upcoming,
      missed,
      attendanceRate,
      categoriesCount: categoryBreakdown.length,
    },
    categoryBreakdown,
    source,
  };
}

/**
 * Fetches a user's real registered & attended events across all events.
 * Uses Admin SDK when available to read live `checkedIn` status (and match guest registrations by email).
 * Never returns sensitive fields like email, phone, or rollNo from registration docs.
 */
export async function getProfileEventActivity(params: {
  uid: string;
  email?: string;
}): Promise<ProfileActivityResult> {
  const uid = (params.uid || '').trim();
  const email = (params.email || '').trim().toLowerCase();

  if (!uid) {
    return buildActivityResult([], 'fallback');
  }

  try {
    const adminDb = getAdminFirestore();
    const eventsSnap = await adminDb.collection('events').orderBy('date', 'desc').get();
    const results: ProfileEventItem[] = [];
    const seenEventIds = new Set<string>();

    await Promise.all(
      eventsSnap.docs.map(async (evDoc) => {
        const evData = evDoc.data() || {};
        const regCol = evDoc.ref.collection('registrations');
        let matchedDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;

        const byUid = await regCol.where('userId', '==', uid).limit(1).get();
        if (!byUid.empty) {
          matchedDoc = byUid.docs[0];
        } else if (email) {
          // Match exact or lowercase email if user registered before signing in
          const byEmail = await regCol.where('email', '==', params.email || email).limit(1).get();
          if (!byEmail.empty) {
            matchedDoc = byEmail.docs[0];
          } else if (params.email && params.email !== email) {
            const byLower = await regCol.where('email', '==', email).limit(1).get();
            if (!byLower.empty) matchedDoc = byLower.docs[0];
          }
        }

        if (!matchedDoc || seenEventIds.has(evDoc.id)) return;
        seenEventIds.add(evDoc.id);

        const rd = matchedDoc.data() || {};
        const eventDateIso = toIsoString(evData.date);
        const checkedIn = Boolean(rd.checkedIn);
        const { isUpcoming, status } = computeStatus(eventDateIso, checkedIn);

        results.push({
          eventId: evDoc.id,
          eventTitle: String(evData.title || 'Untitled Event'),
          category: String(evData.category || 'Workshop'),
          eventDate: eventDateIso,
          eventTime: String(evData.time || ''),
          venue: String(evData.venue || ''),
          bannerImage:
            typeof evData.bannerImage === 'string'
              ? evData.bannerImage
              : typeof evData.listImage === 'string'
              ? evData.listImage
              : undefined,
          registeredAt: toIsoString(rd.registeredAt),
          checkedIn,
          checkedInAt: rd.checkedInAt ? toIsoString(rd.checkedInAt) : undefined,
          isUpcoming,
          status,
        });
      })
    );

    // Also include any legacy entries only in users/{uid}/registeredEvents
    try {
      const legacySnap = await adminDb.collection('users').doc(uid).collection('registeredEvents').get();
      for (const d of legacySnap.docs) {
        const data = d.data() || {};
        const eventId = String(data.eventId || d.id);
        if (seenEventIds.has(eventId)) continue;
        seenEventIds.add(eventId);
        const eventDateIso = toIsoString(data.eventDate);
        const checkedIn = Boolean(data.checkedIn);
        const { isUpcoming, status } = computeStatus(eventDateIso, checkedIn);
        results.push({
          eventId,
          eventTitle: String(data.eventTitle || 'Registered Event'),
          category: String(data.category || 'Event'),
          eventDate: eventDateIso,
          eventTime: String(data.eventTime || ''),
          venue: String(data.venue || ''),
          registeredAt: toIsoString(data.registeredAt),
          checkedIn,
          checkedInAt: data.checkedInAt ? toIsoString(data.checkedInAt) : undefined,
          isUpcoming,
          status,
        });
      }
    } catch {
      // Ignore legacy fallback error
    }

    return buildActivityResult(results, 'admin');
  } catch (err) {
    console.warn('[getProfileEventActivity] Admin SDK unavailable, falling back to user subcollection:', err);
    try {
      const q = query(collection(clientDb, 'users', uid, 'registeredEvents'), orderBy('registeredAt', 'desc'));
      const snap = await getDocs(q);
      const fallbackEvents: ProfileEventItem[] = snap.docs.map((d) => {
        const data = d.data() || {};
        const eventDateIso = toIsoString(data.eventDate);
        const checkedIn = Boolean(data.checkedIn);
        const { isUpcoming, status } = computeStatus(eventDateIso, checkedIn);
        return {
          eventId: String(data.eventId || d.id),
          eventTitle: String(data.eventTitle || 'Registered Event'),
          category: String(data.category || 'Event'),
          eventDate: eventDateIso,
          eventTime: String(data.eventTime || ''),
          venue: String(data.venue || ''),
          registeredAt: toIsoString(data.registeredAt),
          checkedIn,
          checkedInAt: data.checkedInAt ? toIsoString(data.checkedInAt) : undefined,
          isUpcoming,
          status,
        };
      });
      return buildActivityResult(fallbackEvents, 'fallback');
    } catch {
      return buildActivityResult([], 'fallback');
    }
  }
}
