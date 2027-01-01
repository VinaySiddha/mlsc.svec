import { z } from 'zod';
import { goFetch } from './core';

export interface SystemLog {
  id?: string;
  type: 'activity' | 'error';
  message: string;
  details?: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  timestamp: string;
  meta?: any;
}

export interface BugReport {
  id?: string;
  title: string;
  description: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export async function logActivityAction(
  message: string,
  details?: string,
  userId?: string,
  userName?: string,
  userEmail?: string,
  meta?: any
) {
  const res = await goFetch<{ success: boolean }>('/v1/operations/logs', {
    method: 'POST',
    body: JSON.stringify({
      type: 'activity',
      message,
      details: details || '',
      userId: userId || 'system',
      userName: userName || 'System',
      userEmail: userEmail || '',
      meta: meta || null,
    }),
  });
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function logErrorAction(
  message: string,
  details?: string,
  userId?: string,
  userName?: string,
  userEmailOrMeta?: string | any,
  meta?: any
) {
  const userEmail =
    typeof userEmailOrMeta === 'string'
      ? userEmailOrMeta
      : userEmailOrMeta?.userEmail || userEmailOrMeta?.email || '';
  const finalMeta =
    typeof userEmailOrMeta === 'object' && userEmailOrMeta !== null && !meta
      ? userEmailOrMeta
      : meta || null;

  const res = await goFetch<{ success: boolean }>('/v1/operations/logs', {
    method: 'POST',
    body: JSON.stringify({
      type: 'error',
      message,
      details: details || '',
      userId: userId || 'system',
      userName: userName || 'System',
      userEmail,
      meta: finalMeta,
    }),
  });
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function submitBugReportAction(
  title: string,
  description: string,
  userId?: string,
  userName?: string,
  userEmail?: string,
  severity = 'medium',
  category = 'other',
  imageUrl = ''
) {
  const res = await goFetch<{ success: boolean; id: string }>('/v1/operations/bugs', {
    method: 'POST',
    body: JSON.stringify({
      title,
      description,
      userId: userId || 'anonymous',
      userName: userName || 'Anonymous',
      userEmail: userEmail || '',
      severity,
      category,
      imageUrl,
      upvotedBy: [],
      comments: [],
    }),
  });
  if (!res.ok) return { success: false, error: res.error };
  return { success: true, id: res.data.id };
}

export async function getLogsAction(type?: 'activity' | 'error', limitCount = 50) {
  const res = await goFetch<{ items: any[] }>('/v1/admin/operations/activity');
  if (!res.ok) return { logs: [], error: res.error };
  let logs = res.data.items || [];
  if (type) logs = logs.filter((l) => l.type === type);
  logs.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  return { logs: logs.slice(0, limitCount) };
}

export interface UnifiedLogEntry {
  id: string;
  source: string;
  category: string;
  severity: 'info' | 'warning' | 'error' | string;
  title: string;
  details?: string;
  actor?: string;
  email?: string;
  status?: string;
  timestamp: string;
  meta?: Record<string, any>;
}

export async function getUnifiedLogsAction(params?: {
  category?: string;
  severity?: string;
  search?: string;
  limit?: number;
}): Promise<{
  logs: UnifiedLogEntry[];
  counts: Record<string, number>;
  totalMatch: number;
  generatedAt?: string;
  error?: string;
}> {
  const qs = new URLSearchParams();
  if (params?.category && params.category !== 'all') qs.set('category', params.category);
  if (params?.severity && params.severity !== 'all') qs.set('severity', params.severity);
  if (params?.search) qs.set('search', params.search);
  if (params?.limit) qs.set('limit', String(params.limit));

  const res = await goFetch<{
    logs: UnifiedLogEntry[];
    counts: Record<string, number>;
    totalMatch: number;
    generatedAt: string;
  }>(`/v1/admin/operations/logs${qs.toString() ? `?${qs.toString()}` : ''}`);

  if (!res.ok) {
    return { logs: [], counts: { total: 0 }, totalMatch: 0, error: res.error };
  }
  return {
    logs: res.data.logs || [],
    counts: res.data.counts || { total: 0 },
    totalMatch: res.data.totalMatch ?? 0,
    generatedAt: res.data.generatedAt,
  };
}

export async function getBugReportsAction(limitCount = 50) {
  const res = await goFetch<{ items: any[] }>('/v1/admin/operations/bugs');
  if (!res.ok) return { bugReports: [], error: res.error };
  return { bugReports: (res.data.items || []).slice(0, limitCount) };
}

export async function resolveBugReportAction(id: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/operations/bugs/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status: 'resolved' }) }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function reopenBugReportAction(id: string, identifier: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/operations/bugs/${encodeURIComponent(id)}/reopen`,
    { method: 'POST', body: JSON.stringify({ identifier }) }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function getCommunityReportsAction(limitCount = 50) {
  const res = await goFetch<{ items: any[] }>('/v1/admin/operations/moderation');
  if (!res.ok) return { reports: [], error: res.error };
  return { reports: (res.data.items || []).slice(0, limitCount) };
}

export async function addBugReportCommentAction(
  bugId: string,
  userName: string,
  userEmail: string,
  content: string
) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/operations/bugs/${encodeURIComponent(bugId)}/comments`,
    { method: 'POST', body: JSON.stringify({ userName, userEmail, content }) }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function toggleBugUpvoteAction(bugId: string, userEmail: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/operations/bugs/${encodeURIComponent(bugId)}/upvote`,
    { method: 'POST', body: JSON.stringify({ userEmail }) }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function getSystemHealthAction() {
  const res = await goFetch<any>('/v1/operations/health');
  if (!res.ok) {
    return {
      success: false,
      error: res.error,
      dbStatus: 'degraded',
      dbLatency: -1,
      aiStatus: 'offline',
      mailStatus: 'offline',
      serverTime: new Date().toISOString(),
    };
  }
  return res.data;
}

const contactSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  email: z.string().email('Please enter a valid email address.'),
  subject: z.string().min(3, 'Subject must be at least 3 characters.'),
  message: z.string().min(10, 'Message must be at least 10 characters.'),
});

export async function submitContactForm(data: any) {
  const parsed = contactSchema.safeParse(data);
  if (!parsed.success) return { error: 'Invalid form data. Please check your inputs.' };
  const res = await goFetch<{ success: boolean }>('/v1/operations/contact', {
    method: 'POST',
    body: JSON.stringify(parsed.data),
  });
  return res.ok ? { success: true } : { error: res.error };
}

export async function submitContributorApplicationAction(
  name: string,
  email: string,
  github: string,
  department: string,
  skills: string,
  message: string
) {
  const res = await goFetch<{ success: boolean; id: string }>('/v1/operations/contributors', {
    method: 'POST',
    body: JSON.stringify({ name, email, github: github || '', department, skills, message }),
  });
  return res.ok ? { success: true, id: res.data.id } : { success: false, error: res.error };
}

export async function approveContributorAction(appId: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/operations/contributors/${encodeURIComponent(appId)}/approve`,
    { method: 'POST' }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function submitPullRequestAction(
  name: string,
  email: string,
  prLink: string,
  branchName: string,
  title: string,
  description: string
) {
  const res = await goFetch<{ success: boolean; id: string }>('/v1/operations/pull-requests', {
    method: 'POST',
    body: JSON.stringify({ name, email, prLink, branchName, title, description }),
  });
  return res.ok ? { success: true, id: res.data.id } : { success: false, error: res.error };
}

export async function mergePullRequestAction(prId: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/operations/pull-requests/${encodeURIComponent(prId)}/merge`,
    { method: 'POST' }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function requestMoreDetailsAction(appId: string, feedback: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/operations/contributors/${encodeURIComponent(appId)}/request-details`,
    { method: 'POST', body: JSON.stringify({ feedback }) }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function resubmitApplicationDetailsAction(
  appId: string,
  github: string,
  skills: string,
  message: string
) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/operations/contributors/${encodeURIComponent(appId)}/resubmit`,
    { method: 'POST', body: JSON.stringify({ github, skills, message }) }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function submitServiceRequestAction(
  serviceType: string,
  userName: string,
  userEmail: string,
  department: string,
  parameters: string,
  description: string
) {
  const res = await goFetch<{ success: boolean; id: string }>('/v1/operations/services', {
    method: 'POST',
    body: JSON.stringify({ serviceType, userName, userEmail, department, parameters, description }),
  });
  return res.ok ? { success: true, id: res.data.id } : { success: false, error: res.error };
}

export async function updateServiceRequestStatusAction(id: string, status: string) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/operations/services/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}

export async function executeServiceAction(
  requestId: string,
  serviceId: string,
  parameters: string,
  description: string,
  userEmail: string,
  userName: string
) {
  const res = await goFetch<{ success: boolean }>(
    `/v1/admin/operations/services/${encodeURIComponent(requestId)}/execute`,
    {
      method: 'POST',
      body: JSON.stringify({ serviceId, parameters, description, userEmail, userName }),
    }
  );
  return res.ok ? { success: true } : { success: false, error: res.error };
}
