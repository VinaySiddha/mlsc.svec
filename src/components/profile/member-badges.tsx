'use client';

import {
  Award,
  CalendarCheck,
  Code2,
  Coins,
  Flame,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import type { UserProfile } from '@/types/user';
import type { ProfileActivityResult } from '@/app/actions/profile-actions';
import { computeProfileCompleteness } from './profile-utils';
import { cn } from '@/lib/utils';

interface MemberBadgesProps {
  profile: UserProfile;
  activity: ProfileActivityResult;
  compact?: boolean;
}

interface BadgeDef {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  earned: boolean;
  progress?: string;
  accent: string;
}

export function MemberBadges({ profile, activity, compact = false }: MemberBadgesProps) {
  const { attended, totalRegistered, attendanceRate, missed } = activity.stats;
  const pastCount = attended + missed;
  const coins = profile.coins || 0;
  const solved = profile.studyProblemsSolved || 0;
  const followers = profile.followersCount || 0;
  const completeness = computeProfileCompleteness(profile);

  const created = profile.createdAt ? new Date(profile.createdAt) : null;
  const daysMember =
    created && !Number.isNaN(created.getTime())
      ? Math.max(0, Math.floor((Date.now() - created.getTime()) / (1000 * 60 * 60 * 24)))
      : 0;

  const badges: BadgeDef[] = [
    {
      id: 'veteran',
      title: daysMember >= 180 ? 'Chapter Veteran' : 'Early Member',
      description:
        daysMember >= 180
          ? 'Active member for 6+ months'
          : 'Welcome to the MLSC community',
      icon: ShieldCheck,
      earned: Boolean(profile.createdAt),
      progress: daysMember >= 180 ? '6+ mo' : `${daysMember}d`,
      accent: 'text-[#669DF6] bg-[#4285F4]/15 border-[#4285F4]/30',
    },
    {
      id: 'first-event',
      title: 'First Step',
      description: 'Registered for your first MLSC event',
      icon: Sparkles,
      earned: totalRegistered >= 1,
      progress: `${Math.min(totalRegistered, 1)}/1`,
      accent: 'text-cyan-300 bg-cyan-500/15 border-cyan-500/30',
    },
    {
      id: 'explorer',
      title: 'Event Explorer',
      description: 'Attended 3 or more community events',
      icon: CalendarCheck,
      earned: attended >= 3,
      progress: `${Math.min(attended, 3)}/3`,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
    },
    {
      id: 'regular',
      title: 'Community Regular',
      description: 'Checked in to 5+ MLSC sessions',
      icon: Flame,
      earned: attended >= 5,
      progress: `${Math.min(attended, 5)}/5`,
      accent: 'text-orange-400 bg-orange-500/15 border-orange-500/30',
    },
    {
      id: 'perfect',
      title: 'Perfect Attendance',
      description: '100% check-in rate across 2+ past events',
      icon: Trophy,
      earned: pastCount >= 2 && attendanceRate === 100,
      progress: `${attendanceRate}%`,
      accent: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
    },
    {
      id: 'solver',
      title: 'Problem Solver',
      description: 'Solved 10+ roadmap study problems',
      icon: Code2,
      earned: solved >= 10,
      progress: `${Math.min(solved, 10)}/10`,
      accent: 'text-violet-300 bg-violet-500/15 border-violet-500/30',
    },
    {
      id: 'coins',
      title: 'Coin Collector',
      description: 'Earned 50 or more MLSC Coins',
      icon: Coins,
      earned: coins >= 50,
      progress: `${Math.min(coins, 50)}/50`,
      accent: 'text-yellow-300 bg-yellow-500/15 border-yellow-500/30',
    },
    {
      id: 'networker',
      title: 'Connector',
      description: 'Reached 5+ community followers',
      icon: Users,
      earned: followers >= 5,
      progress: `${Math.min(followers, 5)}/5`,
      accent: 'text-pink-300 bg-pink-500/15 border-pink-500/30',
    },
    {
      id: 'complete',
      title: 'All-Star Profile',
      description: 'Completed 100% of profile details',
      icon: Award,
      earned: completeness.percent === 100,
      progress: `${completeness.percent}%`,
      accent: 'text-teal-300 bg-teal-500/15 border-teal-500/30',
    },
  ];

  const earnedCount = badges.filter((b) => b.earned).length;
  const visible = compact ? badges.slice(0, 6) : badges;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-300" />
          <h3 className="text-sm font-semibold text-white">Achievements</h3>
        </div>
        <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-white/60 tabular-nums">
          {earnedCount} / {badges.length} unlocked
        </span>
      </div>

      <div className={cn('grid gap-2.5', compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3')}>
        {visible.map((badge) => {
          const Icon = badge.icon;
          return (
            <div
              key={badge.id}
              className={cn(
                'group relative rounded-2xl border p-3.5 transition-all duration-200',
                badge.earned
                  ? 'border-white/[0.12] bg-white/[0.03] hover:border-white/[0.22] hover:bg-white/[0.05]'
                  : 'border-white/[0.06] bg-white/[0.01] opacity-55 hover:opacity-80'
              )}
            >
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-transform group-hover:scale-105',
                    badge.earned
                      ? badge.accent
                      : 'border-white/[0.08] bg-white/[0.03] text-white/30'
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <p className={cn('text-xs font-semibold truncate', badge.earned ? 'text-white' : 'text-white/55')}>
                      {badge.title}
                    </p>
                    {badge.progress && (
                      <span
                        className={cn(
                          'shrink-0 text-[10px] font-medium tabular-nums',
                          badge.earned ? 'text-emerald-400' : 'text-white/35'
                        )}
                      >
                        {badge.progress}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-white/40 leading-snug mt-0.5 line-clamp-2">
                    {badge.description}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
