import { notificationSchema } from '@/schemas/notification';
import { goFetch, setBrowserCookie } from './core';

type NotificationsResult = {
  notifications?: { id: string; message: string; createdAt?: any }[];
  error?: string;
};

let cachedNotifs: { data: { id: string; message: string; createdAt?: any }[]; expiresAt: number } | null = null;
let inflightNotifs: Promise<NotificationsResult> | null = null;

export function invalidateNotificationsCache() {
  cachedNotifs = null;
  inflightNotifs = null;
}

export async function getNotifications(): Promise<NotificationsResult> {
  const isBrowser = typeof window !== 'undefined';
  if (isBrowser && cachedNotifs && Date.now() < cachedNotifs.expiresAt) {
    return { notifications: cachedNotifs.data };
  }
  if (isBrowser && inflightNotifs) {
    return inflightNotifs;
  }
  const promise = goFetch<{ notifications: { id: string; message: string; createdAt?: any }[] }>('/v1/notifications').then(
    (res) => {
      inflightNotifs = null;
      if (!res.ok) return { error: res.error };
      const list = res.data.notifications || [];
      if (isBrowser) {
        cachedNotifs = { data: list, expiresAt: Date.now() + 120_000 };
      }
      return { notifications: list };
    }
  );
  if (isBrowser) inflightNotifs = promise;
  return promise;
}

export async function addNotification(values: any) {
  const parsed = notificationSchema.safeParse(values);
  if (!parsed.success) return { error: 'Invalid notification data.' };
  const res = await goFetch<{ success: boolean; id: string }>('/v1/admin/notifications', {
    method: 'POST',
    body: JSON.stringify({ message: parsed.data.message }),
  });
  if (res.ok) invalidateNotificationsCache();
  return res.ok ? { success: true } : { error: res.error };
}

export async function deleteNotification(id: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/notifications/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
  if (res.ok) invalidateNotificationsCache();
  return res.ok ? { success: true } : { error: res.error };
}

export async function getLatestAnnouncement() {
  const res = await goFetch<{ notifications: { id: string; message: string }[] }>('/v1/notifications');
  if (!res.ok) return { announcement: null, error: res.error };
  return { announcement: res.data.notifications?.[0] || null, error: null };
}

export async function setAdminChapterAction(chapter: string) {
  if (typeof window !== 'undefined') {
    setBrowserCookie('admin_chapter', chapter, 60 * 60 * 24 * 30);
    return { success: true };
  }
  try {
    const { cookies } = await import('next/headers');
    const store = await cookies();
    store.set('admin_chapter', chapter, { path: '/' });
  } catch {
    // Ignore outside request context
  }
  return { success: true };
}

export async function getGlobalSettings() {
  const res = await goFetch<{ settings: any; chapterCounts?: Record<string, number> }>('/v1/settings/public');
  if (!res.ok) return { error: res.error };
  return { settings: res.data.settings, chapterCounts: res.data.chapterCounts || {} };
}

export async function updateChapterSettingsAction(
  chapter: string,
  values: { isHiringOpen?: boolean; isTeamVisible?: boolean; registrationLimit?: number }
) {
  const res = await goFetch<{ success: boolean }>('/v1/admin/settings/chapter', {
    method: 'PATCH',
    body: JSON.stringify({ chapter, ...values }),
  });
  return res.ok ? { success: true } : { error: res.error };
}

export async function setActiveChapterAction(chapter: string) {
  const res = await goFetch<{ success: boolean }>('/v1/admin/settings/active-chapter', {
    method: 'PATCH',
    body: JSON.stringify({ chapter }),
  });
  return res.ok ? { success: true } : { error: res.error };
}

export async function createNewChapterAction(chapter: string) {
  const trimmed = chapter.trim();
  if (!trimmed || !/^\d+\.\d+$/.test(trimmed)) {
    return { error: 'Invalid chapter name. Please use format like "5.0".' };
  }
  const res = await goFetch<{ success: boolean }>('/v1/admin/settings/chapter', {
    method: 'PATCH',
    body: JSON.stringify({ chapter: trimmed, isHiringOpen: false, isTeamVisible: true }),
  });
  return res.ok ? { success: true } : { error: res.error };
}

export async function fetchAndCacheJobs() {
  const res = await goFetch<{ jobs: any[]; meta: any }>('/v1/jobs');
  if (!res.ok) return { jobs: [], error: res.error };
  return { jobs: res.data.jobs || [], meta: res.data.meta || null, error: null } as any;
}

export async function trackApplicationAction(referenceId: string) {
  if (!referenceId || referenceId.trim().length < 5) {
    return { error: 'Please enter a valid Reference ID.' };
  }
  const ref = referenceId.trim().toUpperCase();
  const res = await goFetch<{ application: any }>(
    `/v1/applications/track/${encodeURIComponent(ref)}`
  );
  if (!res.ok || !res.data.application) {
    return { error: 'No application found with that Reference ID. Please check and try again.' };
  }
  return { application: res.data.application };
}

export async function getAtsUserAttemptsAction(email: string) {
  const res = await goFetch<any>('/v1/ats/attempts', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
  return res.ok ? res.data : { success: false, error: res.error };
}

export async function createAtsPaymentAction(email: string, utr: string) {
  const res = await goFetch<{ success: boolean; id: string }>('/v1/ats/payments', {
    method: 'POST',
    body: JSON.stringify({ email, utr }),
  });
  return res.ok ? { success: true, id: res.data.id } : { success: false, error: res.error };
}

export async function verifyAtsPaymentAction(paymentId: string, approve: boolean) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/ats/payments/${encodeURIComponent(paymentId)}/verify`,
    { method: 'POST', body: JSON.stringify({ approve }) }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function setApplicationsEnabledAction(enabled: boolean) {
  const res = await goFetch<{ success: boolean; applicationsEnabled: boolean }>(
    '/v1/admin/settings/applications-loading',
    { method: 'PATCH', body: JSON.stringify({ enabled }) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true, applicationsEnabled: res.data.applicationsEnabled };
}

export async function runAtsAnalysisAction(
  email: string,
  resumeText: string,
  jobDescription: string,
  companyName: string,
  userDisplayName: string
) {
  const res = await goFetch<{ success: boolean; feedbackHtml: string }>('/v1/ats/analyze', {
    method: 'POST',
    body: JSON.stringify({ email, resumeText, jobDescription, companyName, userDisplayName }),
  });
  return res.ok ? res.data : { success: false, error: res.error };
}
