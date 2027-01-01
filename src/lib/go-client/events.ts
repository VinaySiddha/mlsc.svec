import papaparse from 'papaparse';
import { eventFormSchema, registrationSchema } from '@/schemas/event';
import { getBrowserCookie, getGoApiBaseUrl, goFetch } from './core';
import { logActivityAction, logErrorAction } from './operations';

export async function fetchGoEventExport(eventId: string, format: 'xlsx' | 'csv' = 'xlsx'): Promise<Response> {
  const base = getGoApiBaseUrl();
  if (!base) {
    throw new Error('NEXT_PUBLIC_GO_API_URL is not configured.');
  }
  const headers = new Headers();
  let sessionToken: string | null = null;
  if (typeof window !== 'undefined') {
    try {
      sessionToken = window.localStorage.getItem('mlsc_admin_token');
    } catch {
      sessionToken = null;
    }
  }
  if (!sessionToken) {
    sessionToken = getBrowserCookie('session');
  }
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }
  return fetch(`${base}/v1/admin/events/${encodeURIComponent(eventId)}/export?format=${format}`, {
    headers,
    credentials: 'include',
    cache: 'no-store',
  });
}

export async function createEvent(formData: FormData) {
  const values = Object.fromEntries(formData.entries());
  const parsed = eventFormSchema
    .omit({ bannerImage: true, listImage: true, highlightImages: true, speakers: true, timeline: true })
    .safeParse({
      ...values,
      date: new Date(values.date as string),
      registrationDeadline: values.registrationDeadline
        ? new Date(values.registrationDeadline as string)
        : undefined,
      registrationOpen: values.registrationOpen === 'true',
      registrationLimit: values.registrationLimit
        ? parseInt(values.registrationLimit as string, 10)
        : 0,
      registrationFee: values.registrationFee
        ? parseFloat(values.registrationFee as string)
        : 0,
    });

  if (!parsed.success) return { error: 'Invalid event data.' };

  const res = await goFetch<{ success: boolean; id: string }>('/v1/admin/events', {
    method: 'POST',
    body: JSON.stringify({
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      date: parsed.data.date.toISOString(),
      time: parsed.data.time,
      venue: parsed.data.venue,
      eventLink: parsed.data.eventLink || '',
      feedbackLink: parsed.data.feedbackLink || '',
      registrationOpen: parsed.data.registrationOpen,
      registrationLimit: parsed.data.registrationLimit || 0,
      registrationFee: parsed.data.registrationFee || 0,
    }),
  });
  if (!res.ok) {
    await logErrorAction('Event Creation Failed', res.error);
    return { error: `Failed to create event: ${res.error}` };
  }

  await logActivityAction(
    'Event Created',
    `Admin created event "${parsed.data.title}" at ${parsed.data.venue}. ID: ${res.data.id}`,
    undefined,
    'Admin'
  );
  return { success: true, id: res.data.id };
}

export async function updateEvent(id: string, formData: FormData) {
  const values = Object.fromEntries(formData.entries());
  const parsed = eventFormSchema
    .omit({ bannerImage: true, listImage: true, highlightImages: true, speakers: true, timeline: true })
    .safeParse({
      ...values,
      date: new Date(values.date as string),
      registrationDeadline: values.registrationDeadline
        ? new Date(values.registrationDeadline as string)
        : undefined,
      registrationOpen: values.registrationOpen === 'true',
      registrationLimit: values.registrationLimit
        ? parseInt(values.registrationLimit as string, 10)
        : 0,
      registrationFee: values.registrationFee
        ? parseFloat(values.registrationFee as string)
        : 0,
    });

  if (!parsed.success) return { error: 'Invalid event data.' };

  const res = await goFetch<{ success: boolean }>(`/v1/admin/events/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify({
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      date: parsed.data.date.toISOString(),
      time: parsed.data.time,
      venue: parsed.data.venue,
      eventLink: parsed.data.eventLink || '',
      feedbackLink: parsed.data.feedbackLink || '',
      registrationOpen: parsed.data.registrationOpen,
      registrationLimit: parsed.data.registrationLimit || 0,
      registrationFee: parsed.data.registrationFee || 0,
    }),
  });
  if (!res.ok) {
    await logErrorAction('Event Update Failed', res.error);
    return { error: `Failed to update event: ${res.error}` };
  }
  return { success: true };
}

export async function deleteEvent(id: string) {
  const res = await goFetch<{ success: boolean }>(`/v1/admin/events/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function deleteEventRegistrationAction(
  eventId: string,
  registrationId: string,
  userId?: string
) {
  const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/events/${encodeURIComponent(eventId)}/registrations/${encodeURIComponent(registrationId)}${qs}`,
    { method: 'DELETE' }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function getEvents() {
  const res = await goFetch<{ events: any[] }>('/v1/events');
  if (!res.ok) return { error: `Failed to fetch events: ${res.error}` };
  return { events: res.data.events || [], error: null };
}

export async function getEventById(id: string) {
  const res = await goFetch<{ event: any }>(`/v1/events/${encodeURIComponent(id)}`);
  if (!res.ok) return { error: res.status === 404 ? 'Event not found.' : res.error };
  return { event: res.data.event };
}

export async function registerForEvent(eventId: string, values: any, userId?: string) {
  const parsed = registrationSchema.safeParse(values);
  if (!parsed.success) return { error: 'Invalid registration data.' };
  const res = await goFetch<{ success: boolean; id: string }>(
    `/v1/events/${encodeURIComponent(eventId)}/register`,
    { method: 'POST', body: JSON.stringify({ ...parsed.data, ...(userId ? { userId } : {}) }) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true, id: res.data.id };
}

export async function sendReminderEmails(eventId: string) {
  const res = await goFetch<{ success: boolean; sentCount: number; failedCount: number }>(
    `/v1/admin/events/${encodeURIComponent(eventId)}/reminders`,
    { method: 'POST' }
  );
  if (!res.ok) return { success: false, count: 0, error: res.error };
  return { success: true, count: res.data.sentCount, failedCount: res.data.failedCount, error: undefined as string | undefined };
}

export async function sendFeedbackEmails(eventId: string) {
  const res = await goFetch<{ success: boolean; sentCount: number; failedCount: number }>(
    `/v1/admin/events/${encodeURIComponent(eventId)}/feedback`,
    { method: 'POST' }
  );
  if (!res.ok) return { success: false, count: 0, error: res.error };
  return { success: true, count: res.data.sentCount, failedCount: res.data.failedCount, error: undefined as string | undefined };
}

export async function getEventRegistrations(eventId: string) {
  const res = await goFetch<{ registrations: any[] }>(
    `/v1/admin/events/${encodeURIComponent(eventId)}/registrations`
  );
  if (!res.ok) return { error: res.error };
  return { registrations: res.data.registrations || [] };
}

export async function exportEventRegistrationsToCsv(eventId: string) {
  const { registrations, error } = await getEventRegistrations(eventId);
  if (error) return { error };
  if (!registrations || registrations.length === 0) return { csvData: null };
  return { success: true, csvData: papaparse.unparse(registrations) };
}

export async function checkInRegistrantAction(
  eventId: string,
  registrationId: string,
  status: boolean
) {
  const res = await goFetch<{ success: boolean; checkedIn: boolean; checkedInAt: string }>(
    `/v1/admin/events/${encodeURIComponent(eventId)}/registrations/${encodeURIComponent(registrationId)}/check-in`,
    { method: 'PATCH', body: JSON.stringify({ checkedIn: status }) }
  );
  if (!res.ok) return { error: res.error };
  const detail = await goFetch<{ registration: any }>(
    `/v1/admin/events/${encodeURIComponent(eventId)}/registrations/${encodeURIComponent(registrationId)}`
  );
  return {
    success: true,
    registration: {
      ...(detail.ok ? detail.data.registration : {}),
      id: registrationId,
      checkedIn: res.data.checkedIn,
      checkedInAt: res.data.checkedInAt || null,
    } as any,
  };
}

export async function getEventRegistrationAction(eventId: string, registrationId: string) {
  const res = await goFetch<{ success: boolean; registration: any }>(
    `/v1/admin/events/${encodeURIComponent(eventId)}/registrations/${encodeURIComponent(registrationId)}`
  );
  if (!res.ok) return { error: res.error };
  return res.data;
}
