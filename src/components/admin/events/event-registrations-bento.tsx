'use client';

import { Users, UserCheck, UserX } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

interface BranchStat {
  name: string;
  count: number;
  percent: number;
}

interface EventRegistrationsBentoProps {
  total: number;
  checkedIn: number;
  limit?: number;
  branches: BranchStat[];
}

export function EventRegistrationsBento({
  total,
  checkedIn,
  limit = 0,
  branches,
}: EventRegistrationsBentoProps) {
  const absent = Math.max(0, total - checkedIn);
  const rate = total > 0 ? Math.round((checkedIn / total) * 100) : 0;
  const fillPercent = limit > 0 ? Math.min(100, Math.round((total / limit) * 100)) : 0;

  const ringData =
    total > 0
      ? [
          { name: 'Present', value: checkedIn, color: '#10b981' },
          { name: 'Absent', value: absent, color: '#27272a' },
        ]
      : [{ name: 'Empty', value: 1, color: '#1f1f23' }];

  const topBranches = branches.slice(0, 4);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* Total Registered */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">Total Registered</p>
            <p className="mt-1 text-3xl font-bold text-white tabular-nums">
              {total}
              {limit > 0 && <span className="text-sm font-normal text-white/35"> / {limit}</span>}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/20 bg-blue-500/10 text-blue-400">
            <Users className="h-4 w-4" />
          </div>
        </div>
        {limit > 0 ? (
          <div className="space-y-1">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-[#4285F4] transition-all"
                style={{ width: `${fillPercent}%` }}
              />
            </div>
            <p className="text-[11px] text-white/40">{fillPercent}% of capacity filled</p>
          </div>
        ) : (
          <p className="text-[11px] text-white/40">Unlimited capacity</p>
        )}
      </div>

      {/* Checked In */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] font-medium text-white/45">Present (Checked In)</p>
            <p className="mt-1 text-3xl font-bold text-emerald-400 tabular-nums">{checkedIn}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-400">
            <UserCheck className="h-4 w-4" />
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-white/45">
          <UserX className="h-3.5 w-3.5 text-white/30" />
          <span>{absent} still absent</span>
        </div>
      </div>

      {/* Attendance Ring */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium text-white/45">Attendance Rate</p>
          <p className="mt-1 text-3xl font-bold text-white tabular-nums">{rate}%</p>
          <p className="mt-1 text-[11px] text-white/40">Live check-in ratio</p>
        </div>
        <div className="h-20 w-20 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={ringData}
                dataKey="value"
                innerRadius={26}
                outerRadius={36}
                startAngle={90}
                endAngle={-270}
                stroke="none"
              >
                {ringData.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              {total > 0 && (
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B0B0D',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '10px',
                    fontSize: '11px',
                    color: '#fff',
                  }}
                />
              )}
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Branches Mini Card */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 flex flex-col justify-between gap-2.5">
        <p className="text-[11px] font-medium text-white/45">Top Branches</p>
        {topBranches.length === 0 ? (
          <p className="text-xs text-white/35 my-auto">No branch data yet.</p>
        ) : (
          <div className="space-y-1.5">
            {topBranches.map((b) => (
              <div key={b.name} className="space-y-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-white/80 truncate">{b.name}</span>
                  <span className="text-white/45 tabular-nums">
                    {b.count} ({b.percent}%)
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-[#4285F4]"
                    style={{ width: `${b.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
