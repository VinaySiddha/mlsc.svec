import { goFetch } from './core';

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

export async function getEventsWithStats(): Promise<{
  events: EventWithStats[];
  error?: string;
}> {
  const res = await goFetch<{ events: EventWithStats[] }>('/v1/admin/events');
  if (!res.ok) return { events: [], error: res.error };
  return { events: res.data.events || [] };
}

export interface CommandPaletteData {
  events: { id: string; title: string; category: string; date: string }[];
  users: { id: string; name: string; email: string; role: string; rollNo?: string }[];
}

export async function getCommandPaletteData(): Promise<CommandPaletteData> {
  const res = await goFetch<CommandPaletteData>('/v1/admin/command-palette');
  if (!res.ok) return { events: [], users: [] };
  return { events: res.data.events || [], users: res.data.users || [] };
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

export async function getAdminUserProfile(identifier: string): Promise<AdminUserDetailResult> {
  const decoded = decodeURIComponent(identifier || '').trim();
  if (!decoded) {
    return { found: false, isGuest: false, user: null, eventHistory: [], error: 'Invalid user identifier' };
  }
  const res = await goFetch<AdminUserDetailResult>(
    `/v1/admin/users/profile?identifier=${encodeURIComponent(decoded)}`
  );
  if (!res.ok) {
    return { found: false, isGuest: false, user: null, eventHistory: [], error: res.error };
  }
  return res.data;
}
