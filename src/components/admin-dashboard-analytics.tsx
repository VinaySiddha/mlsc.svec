'use client';

import React, { useMemo } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Layers,
  PieChart as PieChartIcon,
  TrendingUp,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DashboardCharts } from '@/components/admin/dashboard-charts';

interface AnalyticsData {
  totalApplications: number;
  attendedCount: number;
  hiredCount: number;
  rejectedCount: number;
  techDomainData: { name: string; count: number; attended?: number }[];
  nonTechDomainData: { name: string; count: number; attended?: number }[];
  statusData: { name: string; count: number }[];
  branchData: { name: string; count: number }[];
  yearData: { name: string; count: number }[];
  timelineData?: { date: string; desktop: number; mobile: number }[];
}

const COLORS = ['#4285F4', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#06b6d4', '#ec4899'];

const TOOLTIP_STYLE = {
  backgroundColor: '#0B0B0D',
  border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#ffffff',
};

export function AdminDashboardAnalytics({
  data,
  applications = [],
}: {
  data: AnalyticsData;
  applications?: any[];
}) {
  const safeTotal = data?.totalApplications || 0;
  const attended = data?.attendedCount || 0;
  const hired = data?.hiredCount || 0;
  const rejected = data?.rejectedCount || 0;

  const attendanceRate = safeTotal > 0 ? Math.round((attended / safeTotal) * 100) : 0;
  const hireRate = safeTotal > 0 ? Math.round((hired / safeTotal) * 100) : 0;
  const rejectionRate = safeTotal > 0 ? Math.round((rejected / safeTotal) * 100) : 0;
  const interviewToHireRate = attended > 0 ? Math.round((hired / attended) * 100) : 0;

  const techChartData = useMemo(
    () =>
      (data?.techDomainData || []).map((item) => ({
        name: item.name,
        Applicants: item.count,
        Attended: item.attended || 0,
      })),
    [data?.techDomainData]
  );

  const nonTechChartData = useMemo(
    () =>
      (data?.nonTechDomainData || []).map((item) => ({
        name: item.name,
        Applicants: item.count,
        Attended: item.attended || 0,
      })),
    [data?.nonTechDomainData]
  );

  const branchSorted = useMemo(
    () => [...(data?.branchData || [])].sort((a, b) => b.count - a.count),
    [data?.branchData]
  );
  const maxBranch = branchSorted[0]?.count || 1;

  const funnelStages = [
    { label: 'Submitted', value: safeTotal, pct: 100, color: 'bg-[#4285F4]' },
    { label: 'Interviewed', value: attended, pct: attendanceRate, color: 'bg-cyan-400' },
    { label: 'Hired', value: hired, pct: hireRate, color: 'bg-emerald-400' },
    { label: 'Rejected', value: rejected, pct: rejectionRate, color: 'bg-rose-400' },
  ];

  const hasTimeline = Boolean(data?.timelineData && data.timelineData.length > 0);

  return (
    <div className="space-y-6">
      {/* ── Real Funnel KPI Strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-medium text-white/45">Total Applicants</p>
              <p className="text-3xl font-bold text-white mt-1.5 tabular-nums">
                {safeTotal.toLocaleString()}
              </p>
              <p className="text-[11px] text-white/35 mt-1">Current dataset</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#4285F4]/25 bg-[#4285F4]/10 text-[#669DF6]">
              <Users className="h-4 w-4" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-medium text-white/45">Interview Turnout</p>
              <p className="text-3xl font-bold text-cyan-300 mt-1.5 tabular-nums">
                {attendanceRate}%
              </p>
              <p className="text-[11px] text-white/35 mt-1 tabular-nums">
                {attended.toLocaleString()} interviewed
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/20 bg-cyan-500/10 text-cyan-300">
              <UserCheck className="h-4 w-4" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-medium text-white/45">Selection Rate</p>
              <p className="text-3xl font-bold text-emerald-400 mt-1.5 tabular-nums">{hireRate}%</p>
              <p className="text-[11px] text-white/35 mt-1 tabular-nums">
                {hired.toLocaleString()} hired ({interviewToHireRate}% of interviewed)
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-medium text-white/45">Rejection Rate</p>
              <p className="text-3xl font-bold text-rose-400 mt-1.5 tabular-nums">
                {rejectionRate}%
              </p>
              <p className="text-[11px] text-white/35 mt-1 tabular-nums">
                {rejected.toLocaleString()} rejected
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-400">
              <UserX className="h-4 w-4" />
            </div>
          </div>
        </div>
      </div>

      {/* ── Recruitment Funnel Visual Strip ── */}
      <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Hiring Funnel</h2>
            <p className="text-xs text-white/45 mt-0.5">
              End-to-end applicant progression across the recruitment pipeline.
            </p>
          </div>
          <span className="text-[11px] text-white/40 tabular-nums">
            Live conversion snapshot
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {funnelStages.map((stage) => (
            <div
              key={stage.label}
              className="rounded-xl border border-white/[0.06] bg-[#050507] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-white/70">{stage.label}</span>
                <span className="font-semibold text-white tabular-nums">{stage.pct}%</span>
              </div>
              <p className="text-2xl font-bold text-white tabular-nums">
                {stage.value.toLocaleString()}
              </p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className={`h-full rounded-full ${stage.color} transition-all duration-500`}
                  style={{ width: `${Math.max(stage.value > 0 ? 4 : 0, stage.pct)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Analytics Studio Tabs ── */}
      <Tabs defaultValue="domains" className="space-y-5">
        <div className="overflow-x-auto pb-1 -mx-1 px-1">
          <TabsList className="inline-flex h-auto min-w-max items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-1.5">
            <TabsTrigger
              value="domains"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
            >
              <Layers className="h-3.5 w-3.5" />
              Domains & Demographics
            </TabsTrigger>
            <TabsTrigger
              value="evaluations"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Evaluations & AI Insights
            </TabsTrigger>
            <TabsTrigger
              value="timeline"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Submission Timeline
            </TabsTrigger>
          </TabsList>
        </div>

        {/* ── TAB 1: DOMAINS & DEMOGRAPHICS ── */}
        <TabsContent value="domains" className="mt-0 space-y-5 focus-visible:outline-none">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Technical Domains Bar Chart */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-white">Technical Domains</h3>
                <p className="text-xs text-white/45 mt-0.5">
                  Applicants vs interviewed count per technical track.
                </p>
              </div>
              {techChartData.length === 0 ? (
                <p className="py-16 text-center text-xs text-white/40">No technical domain data.</p>
              ) : (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={techChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="Applicants" fill="#4285F4" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Attended" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Non-Technical Domains Bar Chart */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-white">Non-Technical Domains</h3>
                <p className="text-xs text-white/45 mt-0.5">
                  Applicants vs interviewed count per operations/creative track.
                </p>
              </div>
              {nonTechChartData.length === 0 ? (
                <p className="py-16 text-center text-xs text-white/40">No non-technical domain data.</p>
              ) : (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={nonTechChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="Applicants" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Attended" fill="#10b981" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Status Breakdown Donut */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">Pipeline Status</h3>
                  <p className="text-xs text-white/45 mt-0.5">Distribution by current stage</p>
                </div>
                <PieChartIcon className="h-4 w-4 text-white/35" />
              </div>
              {(data?.statusData || []).length === 0 ? (
                <p className="py-12 text-center text-xs text-white/40">No status data.</p>
              ) : (
                <div className="space-y-4">
                  <div className="h-[190px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.statusData}
                          dataKey="count"
                          nameKey="name"
                          innerRadius={52}
                          outerRadius={78}
                          paddingAngle={3}
                          stroke="none"
                        >
                          {data.statusData.map((_, idx) => (
                            <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5">
                    {data.statusData.map((s, idx) => (
                      <div key={s.name} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 text-white/70 truncate">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                          />
                          {s.name}
                        </span>
                        <span className="font-semibold text-white tabular-nums">{s.count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Branch Ranking + Radar */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-white">Branch Distribution</h3>
                <p className="text-xs text-white/45 mt-0.5">Engineering branch volume</p>
              </div>
              {branchSorted.length === 0 ? (
                <p className="py-12 text-center text-xs text-white/40">No branch data.</p>
              ) : (
                <div className="space-y-4">
                  <div className="h-[190px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={branchSorted}>
                        <PolarGrid stroke="rgba(255,255,255,0.08)" />
                        <PolarAngleAxis dataKey="name" tick={{ fill: 'rgba(255,255,255,0.55)', fontSize: 10 }} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Radar dataKey="count" stroke="#4285F4" fill="#4285F4" fillOpacity={0.35} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-2">
                    {branchSorted.slice(0, 5).map((b) => (
                      <div key={b.name} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-white/75 font-medium">{b.name}</span>
                          <span className="text-white/50 tabular-nums">{b.count}</span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#4285F4]"
                            style={{ width: `${Math.round((b.count / maxBranch) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Academic Year Breakdown */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6">
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-white">Year Distribution</h3>
                <p className="text-xs text-white/45 mt-0.5">Applicants by academic year</p>
              </div>
              {(data?.yearData || []).length === 0 ? (
                <p className="py-12 text-center text-xs text-white/40">No year data.</p>
              ) : (
                <div className="h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.yearData} layout="vertical" margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" horizontal={false} />
                      <XAxis type="number" tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 11 }} axisLine={false} tickLine={false} width={60} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="count" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>
        </TabsContent>

        {/* ── TAB 2: EVALUATIONS & AI INSIGHTS ── */}
        <TabsContent value="evaluations" className="mt-0 focus-visible:outline-none">
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] px-5 py-4">
              <h3 className="text-sm font-semibold text-white">Reviewer Scores & AI Screening Metrics</h3>
              <p className="text-xs text-white/45 mt-0.5">
                Academic standing, evaluation averages, talent tiers, and automated screening breakdowns moved out of the Command Center for focused analysis.
              </p>
            </div>
            <DashboardCharts applications={applications} />
          </div>
        </TabsContent>

        {/* ── TAB 3: SUBMISSION TIMELINE ── */}
        <TabsContent value="timeline" className="mt-0 focus-visible:outline-none">
          <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-white">Submission Velocity</h3>
              <p className="text-xs text-white/45 mt-0.5">
                Daily submission volume recorded during the recruitment cycle (real data only).
              </p>
            </div>
            {!hasTimeline ? (
              <div className="rounded-2xl border border-dashed border-white/[0.08] bg-[#050507] py-16 px-6 text-center">
                <Activity className="h-6 w-6 text-white/30 mx-auto mb-2.5" />
                <p className="text-sm font-medium text-white/75">No timeline series available yet</p>
                <p className="text-xs text-white/40 mt-1">
                  Once daily submission timestamps are returned by analytics, they will plot here automatically.
                </p>
              </div>
            ) : (
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.timelineData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="fillTechTimeline" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4285F4" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#4285F4" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="fillNonTechTimeline" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(val) => {
                        const d = new Date(val);
                        return Number.isNaN(d.getTime())
                          ? val
                          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                      }}
                    />
                    <YAxis tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Area type="monotone" dataKey="desktop" name="Technical" stroke="#4285F4" strokeWidth={2} fill="url(#fillTechTimeline)" />
                    <Area type="monotone" dataKey="mobile" name="Non-Technical" stroke="#10b981" strokeWidth={2} fill="url(#fillNonTechTimeline)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </TabsContent>
      </Tabs>
    </div>
  );
}
