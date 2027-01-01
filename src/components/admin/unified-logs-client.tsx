'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Briefcase,
  Bug,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Download,
  Flag,
  GitPullRequest,
  Mail,
  MessageSquare,
  RefreshCw,
  Search,
  Shield,
  Users,
  Wrench,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { getUnifiedLogsAction, type UnifiedLogEntry } from '@/lib/go-client/operations';

const CATEGORY_META: Record<
  string,
  { label: string; color: string; icon: React.ComponentType<{ className?: string }> }
> = {
  all: { label: 'All Logs', color: 'text-white border-white/15 bg-white/[0.06]', icon: Activity },
  error: { label: 'Errors', color: 'text-rose-300 border-rose-500/30 bg-rose-500/10', icon: AlertTriangle },
  auth: { label: 'Auth & Access', color: 'text-indigo-300 border-indigo-500/30 bg-indigo-500/10', icon: Shield },
  activity: { label: 'Activity', color: 'text-sky-300 border-sky-500/30 bg-sky-500/10', icon: Activity },
  events: { label: 'Events', color: 'text-blue-300 border-blue-500/30 bg-blue-500/10', icon: Calendar },
  applications: { label: 'Applications', color: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10', icon: Briefcase },
  team: { label: 'Team', color: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10', icon: Users },
  payments: { label: 'Payments', color: 'text-amber-300 border-amber-500/30 bg-amber-500/10', icon: Coins },
  email: { label: 'Emails', color: 'text-violet-300 border-violet-500/30 bg-violet-500/10', icon: Mail },
  bugs: { label: 'Bugs', color: 'text-orange-300 border-orange-500/30 bg-orange-500/10', icon: Bug },
  moderation: { label: 'Moderation', color: 'text-pink-300 border-pink-500/30 bg-pink-500/10', icon: Flag },
  contacts: { label: 'Contacts', color: 'text-teal-300 border-teal-500/30 bg-teal-500/10', icon: MessageSquare },
  contributors: { label: 'Contributors', color: 'text-lime-300 border-lime-500/30 bg-lime-500/10', icon: Users },
  pull_requests: { label: 'Pull Requests', color: 'text-fuchsia-300 border-fuchsia-500/30 bg-fuchsia-500/10', icon: GitPullRequest },
  services: { label: 'Services', color: 'text-slate-300 border-slate-500/30 bg-slate-500/10', icon: Wrench },
};

const SEVERITY_BADGE: Record<string, string> = {
  error: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  warning: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  info: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
};

const PAGE_SIZE = 25;

export function UnifiedLogsClient() {
  const [logs, setLogs] = useState<UnifiedLogEntry[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({ total: 0 });
  const [generatedAt, setGeneratedAt] = useState<string>('');
  const [category, setCategory] = useState<string>('all');
  const [severity, setSeverity] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState<number>(1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await getUnifiedLogsAction({ limit: 500 });
    if (res.error) {
      setError(res.error);
      setLogs([]);
    } else {
      setLogs(res.logs);
      setCounts(res.counts);
      setGeneratedAt(res.generatedAt || '');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (category !== 'all') {
        if (category === 'error') {
          if (entry.category !== 'error' && entry.severity !== 'error') return false;
        } else if (entry.category !== category) {
          return false;
        }
      }
      if (severity !== 'all' && entry.severity !== severity) return false;
      if (q) {
        const hay = [
          entry.id,
          entry.source,
          entry.category,
          entry.title,
          entry.details,
          entry.actor,
          entry.email,
          entry.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, category, severity, search]);

  useEffect(() => {
    setPage(1);
  }, [category, severity, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleExportCsv = () => {
    const escape = (v: unknown) => {
      const s = String(v ?? '');
      const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const header = ['Timestamp', 'Category', 'Severity', 'Source', 'Title', 'Actor', 'Email', 'Status', 'Details', 'ID'];
    const rows = filtered.map((l) =>
      [l.timestamp, l.category, l.severity, l.source, l.title, l.actor, l.email, l.status, l.details, l.id]
        .map(escape)
        .join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mlsc-unified-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatTime = (iso: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <div className="space-y-5">
      {/* Top KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Events', value: counts.total ?? logs.length, accent: 'text-white', key: 'all' },
          { label: 'Errors', value: counts.error ?? 0, accent: 'text-rose-300', key: 'error' },
          { label: 'Auth & Security', value: counts.auth ?? 0, accent: 'text-indigo-300', key: 'auth' },
          { label: 'Warnings', value: counts.warning ?? 0, accent: 'text-amber-300', key: 'warning' },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => {
              if (card.key === 'warning') {
                setCategory('all');
                setSeverity((s) => (s === 'warning' ? 'all' : 'warning'));
              } else {
                setSeverity('all');
                setCategory(card.key);
              }
            }}
            className="text-left rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 hover:bg-white/[0.04] hover:border-white/15 transition-all"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/45">
              {card.label}
            </p>
            <p className={cn('text-2xl font-bold mt-1 tabular-nums', card.accent)}>
              {loading ? '—' : card.value}
            </p>
          </button>
        ))}
      </div>

      {/* Classification pills */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(CATEGORY_META).map(([key, meta]) => {
          const count = key === 'all' ? counts.total ?? logs.length : counts[key] ?? 0;
          if (key !== 'all' && key !== 'error' && count === 0) return null;
          const Icon = meta.icon;
          const active = category === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-all',
                active
                  ? meta.color + ' ring-1 ring-white/20'
                  : 'border-white/[0.08] bg-[#0B0B0D] text-white/60 hover:text-white hover:bg-white/[0.05]'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{meta.label}</span>
              <span className="rounded-full bg-black/30 px-1.5 py-0.5 text-[10px] font-mono">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Toolbar */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 border-b border-white/[0.06]">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search message, actor, email, source, ID..."
              className="pl-9 h-9 bg-black/40 border-white/10 text-xs text-white placeholder:text-white/35 rounded-xl"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-0.5">
              {(['all', 'info', 'warning', 'error'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverity(sev)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize transition-colors',
                    severity === sev ? 'bg-white/15 text-white' : 'text-white/45 hover:text-white'
                  )}
                >
                  {sev}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={loadLogs}
              disabled={loading}
              className="h-9 rounded-xl border-white/10 bg-white/[0.03] text-xs text-white/80 hover:bg-white/[0.08]"
            >
              <RefreshCw className={cn('mr-1.5 h-3.5 w-3.5', loading && 'animate-spin')} />
              Refresh
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="h-9 rounded-xl border-white/10 bg-white/[0.03] text-xs text-white/80 hover:bg-white/[0.08]"
            >
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>
        </div>

        {/* Body */}
        {loading ? (
          <div className="divide-y divide-white/[0.05] animate-pulse">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-3.5">
                <div className="h-5 w-20 rounded-full bg-white/[0.06]" />
                <div className="h-5 w-14 rounded-full bg-white/[0.05]" />
                <div className="h-4 flex-1 rounded bg-white/[0.06]" />
                <div className="h-4 w-28 rounded bg-white/[0.04] hidden sm:block" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center space-y-2">
            <AlertTriangle className="h-7 w-7 text-rose-400 mx-auto" />
            <p className="text-sm font-semibold text-white">Failed to load unified logs</p>
            <p className="text-xs text-white/45">{error}</p>
          </div>
        ) : paginated.length === 0 ? (
          <div className="p-10 text-center text-xs text-white/45">
            No log entries match your current filter.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.05]">
            {paginated.map((entry) => {
              const rowKey = `${entry.source}:${entry.id}`;
              const isOpen = expandedId === rowKey;
              const cat = CATEGORY_META[entry.category] || CATEGORY_META.activity;
              const CatIcon = cat.icon;
              return (
                <div key={rowKey} className="hover:bg-white/[0.02] transition-colors">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : rowKey)}
                    className="w-full text-left px-4 py-3 flex items-start sm:items-center gap-3"
                  >
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shrink-0',
                        cat.color
                      )}
                    >
                      <CatIcon className="h-3 w-3" />
                      {cat.label}
                    </span>

                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase shrink-0',
                        SEVERITY_BADGE[entry.severity] || SEVERITY_BADGE.info
                      )}
                    >
                      {entry.severity}
                    </span>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-white truncate">{entry.title}</p>
                      <p className="text-[11px] text-white/40 truncate">
                        {entry.actor || entry.email || entry.source}
                        {entry.status ? ` · ${entry.status}` : ''}
                      </p>
                    </div>

                    <span className="hidden md:block text-[11px] font-mono text-white/40 shrink-0">
                      {formatTime(entry.timestamp)}
                    </span>

                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-white/40 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-white/40 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 bg-black/30 border-t border-white/[0.04] space-y-2 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                        <div>
                          <span className="text-white/35">Source: </span>
                          <span className="font-mono text-white/80">{entry.source}</span>
                        </div>
                        <div>
                          <span className="text-white/35">ID: </span>
                          <span className="font-mono text-white/80">{entry.id}</span>
                        </div>
                        <div>
                          <span className="text-white/35">Time: </span>
                          <span className="font-mono text-white/80">{entry.timestamp || '—'}</span>
                        </div>
                        {(entry.actor || entry.email) && (
                          <div className="sm:col-span-3">
                            <span className="text-white/35">Actor: </span>
                            <span className="text-white/80">
                              {[entry.actor, entry.email].filter(Boolean).join(' · ')}
                            </span>
                          </div>
                        )}
                      </div>
                      {entry.details && (
                        <div className="rounded-xl border border-white/[0.06] bg-[#070709] p-3 text-white/75 whitespace-pre-wrap break-words">
                          {entry.details}
                        </div>
                      )}
                      {entry.meta && Object.keys(entry.meta).length > 0 && (
                        <pre className="rounded-xl border border-white/[0.06] bg-[#070709] p-3 text-[11px] font-mono text-white/65 overflow-x-auto">
                          {JSON.stringify(entry.meta, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Footer pagination */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-white/[0.06] text-[11px] text-white/45">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–
            {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
            {generatedAt ? ` · synced ${formatTime(generatedAt)}` : ''}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="icon"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 w-7 rounded-lg text-white/60 hover:bg-white/[0.06]"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-mono text-white/70">
              {page} / {totalPages}
            </span>
            <Button
              variant="ghost"
              size="icon"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 w-7 rounded-lg text-white/60 hover:bg-white/[0.06]"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
