import papaparse from 'papaparse';
import {
  applicationSchema,
  internalApplicationSchema,
  reviewSchema,
} from '@/schemas/application';
import { getCookieValue, goFetch } from './core';
import { logActivityAction, logErrorAction } from './operations';

export async function submitApplication(formData: FormData) {
  const values = Object.fromEntries(formData.entries());
  delete values.resume;

  const parsed = applicationSchema.safeParse(values);
  if (!parsed.success) return { error: 'Invalid form data. Please check your inputs.' };

  const res = await goFetch<{ success: boolean; referenceId: string; summary?: string }>(
    '/v1/applications',
    { method: 'POST', body: JSON.stringify(parsed.data) }
  );
  if (!res.ok) {
    await logErrorAction(
      'Application Submission Failed',
      `Candidate ${parsed.data.name} (${parsed.data.rollNo}) failed to submit. Error: ${res.error}`
    );
    return { error: res.error };
  }

  await logActivityAction(
    'Application Submitted',
    `Candidate ${parsed.data.name} (${parsed.data.rollNo}) submitted application for ${parsed.data.technicalDomain} domain. Ref: ${res.data.referenceId}`,
    undefined,
    parsed.data.name,
    parsed.data.email,
    { domain: parsed.data.technicalDomain, ref: res.data.referenceId }
  );
  return { success: true, referenceId: res.data.referenceId, summary: res.data.summary };
}

export async function internalRegister(values: any) {
  const parsed = internalApplicationSchema.safeParse(values);
  if (!parsed.success) return { error: 'Invalid form data. Please check your inputs.' };

  const res = await goFetch<{ success: boolean; referenceId: string }>(
    '/v1/applications/internal',
    { method: 'POST', body: JSON.stringify(parsed.data) }
  );
  if (!res.ok) {
    await logErrorAction(
      'Internal Registration Failed',
      `User ${parsed.data.name} (${parsed.data.rollNo}) failed. Error: ${res.error}`
    );
    return { error: res.error };
  }
  return { referenceId: res.data.referenceId };
}

export async function getApplications(params: {
  panelDomain?: string;
  search?: string;
  searchBy?: string;
  searchMode?: string;
  selectionFilter?: string;
  status?: string;
  year?: string;
  branch?: string;
  domain?: string;
  sortByPerformance?: string;
  sortByRecommended?: string;
  page?: string;
  limit?: string;
  lastVisibleId?: string;
  fetchAll?: boolean;
  attendedOnly?: boolean;
  chapter?: string;
}) {
  const cookieChapter = await getCookieValue('admin_chapter');
  const qs = new URLSearchParams();
  const chapter = params.chapter || cookieChapter || '';
  if (chapter) qs.set('chapter', chapter);
  if (params.status) qs.set('status', params.status);
  if (params.branch) qs.set('branch', params.branch);
  if (params.year) qs.set('year', params.year);
  if (params.domain) qs.set('domain', params.domain);
  if (params.search) qs.set('search', params.search);
  if (params.attendedOnly) qs.set('attendedOnly', 'true');

  const res = await goFetch<{ applications: any[]; disabled?: boolean }>(
    `/v1/admin/applications${qs.toString() ? `?${qs.toString()}` : ''}`
  );
  if (!res.ok) {
    return {
      applications: [],
      totalCount: 0,
      totalApplications: 0,
      currentPage: 1,
      hasNextPage: false,
      disabled: false,
      filterCounts: {
        total: 0,
        attended: 0,
        manualSelected: 0,
        aiRecommended: 0,
        statuses: {},
        branches: {},
        years: {},
        domains: {},
      },
      error: res.error,
    };
  }
  if (res.data.disabled) {
    return {
      applications: [],
      totalCount: 0,
      totalApplications: 0,
      currentPage: 1,
      hasNextPage: false,
      disabled: true,
      filterCounts: {
        total: 0,
        attended: 0,
        manualSelected: 0,
        aiRecommended: 0,
        statuses: {},
        branches: {},
        years: {},
        domains: {},
      },
    };
  }
  let apps = res.data.applications || [];
  if (params.panelDomain) {
    apps = apps.filter(
      (a) => a.technicalDomain === params.panelDomain || a.nonTechnicalDomain === params.panelDomain
    );
  }
  const isAiRec = (a: any) => {
    const aiScore =
      a.aiRatings?.overall ??
      (a.ratings && !a.manualRatings && a.status === 'Received' ? a.ratings.overall : 0);
    return a.isAiRecommended !== undefined
      ? Boolean(a.isAiRecommended)
      : a.aiRatings
      ? a.aiRatings.overall >= 3.5
      : aiScore >= 3.5;
  };
  const isManualSel = (a: any) => {
    const rawManualScore =
      a.manualRatings?.overall ??
      (a.ratings && a.aiRatings && a.ratings.overall !== a.aiRatings.overall
        ? a.ratings.overall
        : a.interviewAttended && a.status !== 'Received'
        ? a.ratings?.overall ?? 0
        : 0);
    const hasHumanRated = rawManualScore > 0 && (a.interviewAttended || a.status !== 'Received');
    return Boolean(a.isManualSelected ?? (hasHumanRated ? a.isRecommended ?? false : false));
  };

  if (params.selectionFilter === 'recommended') {
    apps = apps.filter((a) => Boolean(a.isRecommended));
  } else if (params.selectionFilter === 'ai') {
    apps = apps.filter(isAiRec);
  } else if (params.selectionFilter === 'manual') {
    apps = apps.filter(isManualSel);
  }
  apps.sort(
    (a, b) =>
      new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime()
  );

  const filterCounts = {
    total: apps.length,
    attended: 0,
    manualSelected: 0,
    aiRecommended: 0,
    statuses: {} as Record<string, number>,
    branches: {} as Record<string, number>,
    years: {} as Record<string, number>,
    domains: {} as Record<string, number>,
  };
  for (const a of apps) {
    if (a.interviewAttended) filterCounts.attended += 1;
    if (isAiRec(a)) filterCounts.aiRecommended += 1;
    if (isManualSel(a)) filterCounts.manualSelected += 1;
    const st = a.status || 'Received';
    filterCounts.statuses[st] = (filterCounts.statuses[st] || 0) + 1;
    if (a.branch) filterCounts.branches[a.branch] = (filterCounts.branches[a.branch] || 0) + 1;
    if (a.yearOfStudy) filterCounts.years[a.yearOfStudy] = (filterCounts.years[a.yearOfStudy] || 0) + 1;
    if (a.technicalDomain) filterCounts.domains[a.technicalDomain] = (filterCounts.domains[a.technicalDomain] || 0) + 1;
    if (a.nonTechnicalDomain) filterCounts.domains[a.nonTechnicalDomain] = (filterCounts.domains[a.nonTechnicalDomain] || 0) + 1;
  }

  const totalCount = apps.length;
  const pageNum = Math.max(1, parseInt(params.page || '1', 10) || 1);
  const limitNum = params.fetchAll ? totalCount || 1 : Math.max(1, parseInt(params.limit || '20', 10) || 20);
  const hasNextPage = !params.fetchAll && pageNum * limitNum < totalCount;
  if (!params.fetchAll) {
    const start = (pageNum - 1) * limitNum;
    apps = apps.slice(start, start + limitNum);
  }
  return {
    applications: apps,
    totalCount,
    totalApplications: totalCount,
    currentPage: pageNum,
    hasNextPage,
    filterCounts,
    lastVisibleId: apps[apps.length - 1]?.id || null,
  };
}

export async function getApplicationById(id: string) {
  const res = await goFetch<{ application: any }>(
    `/v1/admin/applications/${encodeURIComponent(id)}`
  );
  if (!res.ok) return { error: res.status === 404 ? 'Application not found.' : res.error };
  return { application: res.data.application };
}

export async function saveApplicationReview(data: any) {
  const parsed = reviewSchema.safeParse(data);
  if (!parsed.success) return { error: 'Invalid review data.' };

  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/applications/${encodeURIComponent(parsed.data.id)}/review`,
    { method: 'POST', body: JSON.stringify(parsed.data) }
  );
  if (!res.ok) return { error: res.error };
  await logActivityAction(
    'Application Reviewed',
    `Application ID ${parsed.data.id} was reviewed by interviewer. Status updated.`
  );
  return { success: true };
}

export async function syncReviewedApplicationsAction() {
  const res = await goFetch<{ success: boolean; updatedCount: number; emailCount?: number }>(
    '/v1/admin/applications/sync-reviewed',
    { method: 'POST' }
  );
  if (!res.ok) return { error: res.error };
  return { success: true, updatedCount: res.data.updatedCount, emailCount: res.data.emailCount ?? 0 };
}

export async function toggleRecommendation(id: string, isRecommended: boolean) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/applications/${encodeURIComponent(id)}/recommend`,
    { method: 'PATCH', body: JSON.stringify({ isRecommended }) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function updateApplicantDetailsAction(id: string, data: any) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/applications/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(data) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function deleteApplicationAction(id: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/applications/${encodeURIComponent(id)}`,
    { method: 'DELETE' }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function updateAttendance(firestoreId: string, attended: boolean) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/applications/${encodeURIComponent(firestoreId)}/attendance`,
    { method: 'PATCH', body: JSON.stringify({ attended }) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function bulkUpdateStatus(filters: any, newStatus: string) {
  const res = await goFetch<{ success: boolean; updatedCount: number; emailCount?: number }>(
    '/v1/admin/applications/bulk-status',
    { method: 'POST', body: JSON.stringify({ filters, status: newStatus }) }
  );
  if (!res.ok) return { error: res.error };
  return {
    success: true,
    updatedCount: res.data.updatedCount,
    emailCount: res.data.emailCount ?? 0,
  };
}

export async function bulkUpdateFromCsv(hiredCandidates: { rollNo: string }[]) {
  const res = await goFetch<{ success: boolean; count: number }>(
    '/v1/admin/applications/bulk-csv',
    { method: 'POST', body: JSON.stringify({ candidates: hiredCandidates }) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true, count: res.data.count };
}

export async function bulkProcessList(ids: string[], newStatus: string) {
  const res = await goFetch<{ success: boolean; count: number }>(
    '/v1/admin/applications/bulk-ids',
    { method: 'POST', body: JSON.stringify({ ids, status: newStatus }) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true, count: res.data.count };
}

export async function exportApplicationsToCsv(filters: any) {
  const { applications, error } = (await getApplications({ ...filters, fetchAll: true })) as any;
  if (error) return { error };
  if (!applications || applications.length === 0) return { csvData: null };

  const dataToExport = applications.map((app: any) => ({
    'Reference ID': app.id || '',
    Name: app.name || '',
    Email: app.email || '',
    Phone: app.phone || '',
    'Roll No': app.rollNo || '',
    Branch: app.branch || '',
    Section: app.section || '',
    'Year of Study': app.yearOfStudy || '',
    CGPA: app.cgpa || '',
    Backlogs: app.backlogs || '',
    'Technical Domain': app.technicalDomain || '',
    'Non-Technical Domain': app.nonTechnicalDomain || '',
    LinkedIn: app.linkedin || '',
    Status: app.status || '',
    'Submitted At': app.submittedAt || '',
  }));
  return { success: true, csvData: papaparse.unparse(dataToExport) };
}

export async function exportHiredToCsv() {
  const res = await goFetch<{ candidates: any[] }>('/v1/admin/applications/hired');
  if (!res.ok) return { error: res.error };
  if (!res.data.candidates?.length) return { csvData: null };
  return { success: true, csvData: papaparse.unparse(res.data.candidates) };
}

export async function exportRegisteredExcelToCsv(filters: any) {
  const { applications, error } = (await getApplications({ ...filters, fetchAll: true })) as any;
  if (error) return { error };
  if (!applications || applications.length === 0) return { csvData: null, count: 0 };

  const dataToExport = applications.map((app: any) => ({
    'Roll Number': (app.rollNo || '').toString().trim().toUpperCase() || '-',
    Name: (app.name || '').toString().trim() || '-',
    Year: (app.yearOfStudy || '').toString().trim() || '-',
    Branch: (app.branch || '').toString().trim().toUpperCase() || '-',
    Section: (app.section || '').toString().trim().toUpperCase() || '-',
  }));
  return { success: true, csvData: '\uFEFF' + papaparse.unparse(dataToExport), count: dataToExport.length };
}

export async function getAnalyticsData(panelDomain?: string) {
  const adminChapter = (await getCookieValue('admin_chapter')) || '4.0';
  const qs = new URLSearchParams({ chapter: adminChapter });
  if (panelDomain) qs.set('panelDomain', panelDomain);
  const res = await goFetch<any>(`/v1/admin/applications/analytics?${qs.toString()}`);
  if (!res.ok) return { error: res.error };
  return { analytics: res.data };
}

export async function getInterviewAnalyticsData() {
  const adminChapter = (await getCookieValue('admin_chapter')) || '4.0';
  const res = await goFetch<{ analytics: any }>(
    `/v1/admin/applications/interview-analytics?chapter=${encodeURIComponent(adminChapter)}`
  );
  if (!res.ok) return { error: res.error };
  return { analytics: res.data.analytics };
}

export async function getPanels() {
  const res = await goFetch<{ panels: any[] }>('/v1/admin/applications/panels');
  if (!res.ok) return { error: res.error };
  return { panels: res.data.panels || [] };
}

export async function setDeadline(deadline: Date) {
  const res = await goFetch<{ success: boolean }>('/v1/admin/applications/deadline', {
    method: 'PATCH',
    body: JSON.stringify({ deadline: deadline.toISOString() }),
  });
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function getDeadline() {
  const res = await goFetch<{ deadline: string | null }>('/v1/applications/deadline');
  if (!res.ok) return { error: res.error };
  return { deadline: res.data.deadline };
}

export async function getHiringStatus() {
  const res = await goFetch<any>('/v1/applications/hiring-status');
  if (!res.ok) {
    return {
      error: res.error,
      isHiringOpen: false,
      isHiringOpenRaw: false,
      isLimitReached: false,
      isDeadlinePassed: false,
      registrationLimit: 0,
      currentCount: 0,
      activeChapter: '4.0',
    };
  }
  return { ...res.data };
}

export async function toggleHiringStatus(isOpen: boolean) {
  const res = await goFetch<{ success: boolean }>('/v1/admin/applications/hiring-status', {
    method: 'PATCH',
    body: JSON.stringify({ isOpen }),
  });
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function finalizeHiringCycle() {
  const res = await goFetch<{ success: boolean }>('/v1/admin/applications/finalize', {
    method: 'POST',
  });
  if (!res.ok) return { error: res.error };
  return { success: true };
}

export async function generateCandidateInsightsAction(input: {
  name: string;
  domain: string;
  cgpa?: string;
  resumeSummary?: string;
  joinReason?: string;
  aboutClub?: string;
  anythingElse?: string;
}) {
  const res = await goFetch<{ output: string }>('/v1/admin/ai/candidate-insights', {
    method: 'POST',
    body: JSON.stringify({
      name: input.name,
      domain: input.domain,
      joinReason: input.joinReason || '',
      aboutClub: input.aboutClub || '',
    }),
  });
  if (!res.ok) return { error: res.error };
  try {
    return { success: true, insights: JSON.parse(res.data.output) };
  } catch {
    return { success: true, insights: res.data.output };
  }
}

export async function cleanChapterApplicantsAction(chapter: string = '4.0') {
  const res = await goFetch<{ success: boolean; cleanedCount: number }>(
    '/v1/admin/applications/clean-chapter',
    { method: 'POST', body: JSON.stringify({ chapter }) }
  );
  if (!res.ok) return { error: res.error };
  return { success: true, cleanedCount: res.data.cleanedCount };
}
