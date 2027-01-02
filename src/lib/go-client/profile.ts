import { goFetch } from './core';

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

function buildActivityResult(events: ProfileEventItem[]): ProfileActivityResult {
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
    source: 'admin',
  };
}

/**
 * Fetches the authenticated user's event attendance history directly from the Go backend.
 */
export async function getProfileEventActivity(_params?: {
  uid?: string;
  email?: string;
}): Promise<ProfileActivityResult> {
  const res = await goFetch<{ events: ProfileEventItem[]; stats?: any }>('/v1/profile/me/activity');
  if (!res.ok || !Array.isArray(res.data?.events)) {
    return buildActivityResult([]);
  }
  return buildActivityResult(res.data.events);
}
