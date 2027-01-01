import {
  teamCategorySchema,
  teamMemberSchema,
  teamMemberUpdateSchema,
  completeOnboardingSchema,
} from '@/schemas/team';
import { getCookieValue, goFetch } from './core';
import { logActivityAction, logErrorAction } from './operations';

export async function createTeamCategory(values: any) {
  const parsed = teamCategorySchema.safeParse(values);
  if (!parsed.success) return { error: 'Invalid data.' };
  const res = await goFetch<{ success: boolean; id: string }>('/v1/admin/team/categories', {
    method: 'POST',
    body: JSON.stringify(parsed.data),
  });
  if (!res.ok) {
    await logErrorAction('Category Creation Failed', res.error);
    return { error: res.error };
  }
  await logActivityAction('Team Category Created', `Admin created team category: "${parsed.data.name}"`, undefined, 'Admin');
  return { success: true };
}

export async function getTeamCategories() {
  const res = await goFetch<{ categories: any[] }>('/v1/team/categories');
  if (!res.ok) return { error: res.error };
  return { categories: res.data.categories || [] };
}

export async function getTeamCategoryById(id: string) {
  const res = await goFetch<{ category: any }>(`/v1/team/categories/${encodeURIComponent(id)}`);
  if (!res.ok) return { error: res.status === 404 ? 'Category not found.' : res.error };
  return { category: res.data.category };
}

export async function updateTeamCategory(id: string, values: any) {
  const parsed = teamCategorySchema.safeParse(values);
  if (!parsed.success) return { error: 'Invalid data.' };
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/team/categories/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(parsed.data) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function deleteTeamCategory(id: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/team/categories/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function inviteTeamMember(values: any) {
  const parsed = teamMemberSchema.safeParse(values);
  if (!parsed.success) return { error: 'Invalid input values.' };
  const adminChapter = (await getCookieValue('admin_chapter')) || '3.0';
  const res = await goFetch<{ success: boolean; id: string }>('/v1/admin/team/invite', {
    method: 'POST',
    body: JSON.stringify({ ...parsed.data, chapter: adminChapter }),
  });
  if (!res.ok) return { error: res.error };
  await logActivityAction('Team Member Invited', `Invited ${parsed.data.name} (${parsed.data.email}) to chapter ${adminChapter}`, undefined, 'Admin', parsed.data.email);
  return { success: true };
}

export async function deleteTeamMember(id: string) {
  const res = await goFetch<{ success: boolean }>(`/v1/admin/team/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function resendInvitation(memberId: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/team/members/${encodeURIComponent(memberId)}/resend-invite`,
    { method: 'POST' }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function sendProfileEditLink(memberId: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/team/members/${encodeURIComponent(memberId)}/edit-link`,
    { method: 'POST' }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function bulkResendInvitations() {
  const res = await goFetch<{ success: boolean; count: number }>('/v1/admin/team/bulk-resend', {
    method: 'POST',
  });
  if (!res.ok) return { error: res.error };
  return { success: true, count: res.data.count };
}

export async function bulkSendProfileEditLinks() {
  const res = await goFetch<{ success: boolean; count: number }>('/v1/admin/team/bulk-edit-links', {
    method: 'POST',
  });
  if (!res.ok) return { error: res.error };
  return { success: true, count: res.data.count };
}

export async function updateTeamMember(id: string, formData: FormData) {
  const values = Object.fromEntries(formData.entries());
  const updatePayloadSchema = teamMemberUpdateSchema.omit({ image: true });
  const parsed = updatePayloadSchema.safeParse(values);
  if (!parsed.success) return { error: 'Invalid data provided.' };

  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/team/members/${encodeURIComponent(id)}`,
    { method: 'PUT', body: JSON.stringify(parsed.data) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function getTeamMemberByToken(token: string) {
  const res = await goFetch<{ member: any }>(`/v1/team/onboard/${encodeURIComponent(token)}`);
  if (!res.ok) return { error: res.error };
  return { member: res.data.member };
}

export async function completeOnboarding(formData: FormData) {
  const values = Object.fromEntries(formData.entries());
  const parsed = completeOnboardingSchema.omit({ image: true }).safeParse(values);
  if (!parsed.success) return { error: 'Invalid data provided.' };

  const res = await goFetch<{ success: boolean; member: any }>('/v1/team/onboard', {
    method: 'POST',
    body: JSON.stringify({
      token: parsed.data.token,
      role: typeof values.role === 'string' ? values.role.trim() : '',
      categoryId: typeof values.categoryId === 'string' ? values.categoryId.trim() : '',
      categoryName: typeof values.categoryName === 'string' ? values.categoryName.trim() : '',
      subDomain: typeof values.subDomain === 'string' ? values.subDomain.trim() : '',
      linkedin: parsed.data.linkedin || '',
    }),
  });
  if (!res.ok) return { error: res.error };
  return { success: true, member: res.data.member };
}

export async function bulkImportTeamMembers(payload: {
  chapter: string;
  sendEmails: boolean;
  members: Array<{
    name: string;
    email: string;
    role?: string;
    categoryId?: string;
    categoryName?: string;
    subDomain?: string;
  }>;
}) {
  const res = await goFetch<{
    success: boolean;
    imported: number;
    emailed: number;
    chapter: string;
  }>('/v1/admin/team/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (!res.ok) return { error: res.error };
  return res.data;
}

export async function getTeamMembers(chapter?: string) {
  const qs = chapter ? `?chapter=${encodeURIComponent(chapter)}` : '';
  const res = await goFetch<{ categories: any[]; members: any[] }>(`/v1/team${qs}`);
  if (!res.ok) return { error: res.error };
  const cats = res.data.categories || [];
  const members = (res.data.members || []).filter(
    (m) => !m.status || m.status === 'active'
  );
  const membersByCategory = cats.map((cat) => ({
    ...cat,
    members: members
      .filter(
        (m) =>
          (m.categoryId && m.categoryId === cat.id) ||
          (!m.categoryId && m.categoryName === cat.name)
      )
      .sort((a, b) => (a.order || 0) - (b.order || 0)),
  }));
  return { membersByCategory };
}

export async function getAllTeamMembersWithCategory() {
  const adminChapter = (await getCookieValue('admin_chapter')) || '4.0';
  const res = await goFetch<{ members: any[] }>(
    `/v1/admin/team/members?chapter=${encodeURIComponent(adminChapter)}`
  );
  if (!res.ok) return { error: res.error };
  return { members: res.data.members || [] };
}

export async function getTeamMemberById(id: string) {
  const res = await goFetch<{ member: any }>(`/v1/team/members/${encodeURIComponent(id)}`);
  if (!res.ok) return { error: res.status === 404 ? 'Member not found.' : res.error };
  return { member: res.data.member };
}
