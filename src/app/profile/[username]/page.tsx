'use client';

import { use, useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import {
  getUserByUsername,
  getUserFollowers,
  getUserFollowing,
  followUser,
  unfollowUser,
  isFollowingUser,
} from '@/lib/user-service';
import {
  getProfileEventActivity,
  type ProfileActivityResult,
} from '@/app/actions/profile-actions';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import type { UserProfile } from '@/types/user';
import { ROLE_LABELS } from '@/lib/roles';

import { MLSCLogo } from '@/components/icons';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  Calendar,
  CalendarCheck,
  Check,
  Code2,
  Coins,
  Copy,
  Github,
  Globe,
  GraduationCap,
  Linkedin,
  Loader2,
  MapPin,
  PencilLine,
  TrendingUp,
  User,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { ProfileEventShowcase } from '@/components/profile/profile-event-showcase';
import { MemberBadges } from '@/components/profile/member-badges';
import {
  formatMemberFullDate,
  formatMemberSince,
  getInitials,
  getMemberTenure,
} from '@/components/profile/profile-utils';

const EMPTY_ACTIVITY: ProfileActivityResult = {
  events: [],
  stats: {
    totalRegistered: 0,
    attended: 0,
    upcoming: 0,
    missed: 0,
    attendanceRate: 0,
    categoriesCount: 0,
  },
  categoryBreakdown: [],
  source: 'fallback',
};

interface Props {
  params: Promise<{
    username: string;
  }>;
}

export default function PublicProfilePage({ params }: Props) {
  const { username } = use(params);
  const { user: currentUser, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [targetUser, setTargetUser] = useState<UserProfile | null>(null);
  const [activity, setActivity] = useState<ProfileActivityResult>(EMPTY_ACTIVITY);
  const [loadingData, setLoadingData] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followActionLoading, setFollowActionLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  const [showFollowDialog, setShowFollowDialog] = useState(false);
  const [followDialogType, setFollowDialogType] = useState<'followers' | 'following'>('followers');
  const [followList, setFollowList] = useState<any[]>([]);
  const [loadingFollowList, setLoadingFollowList] = useState(false);

  useEffect(() => {
    (async () => {
      setLoadingData(true);
      const userProfile = await getUserByUsername(username);

      if (!userProfile) {
        setTargetUser(null);
        setLoadingData(false);
        return;
      }

      setTargetUser(userProfile);

      const [act, followStatus] = await Promise.all([
        getProfileEventActivity({ uid: userProfile.uid, email: userProfile.email }),
        currentUser ? isFollowingUser(currentUser.uid, userProfile.uid) : Promise.resolve(false),
      ]);

      setActivity(act);
      setIsFollowing(followStatus);
      setLoadingData(false);
    })();
  }, [username, currentUser]);

  const openFollowModal = async (type: 'followers' | 'following') => {
    if (!targetUser) return;
    setFollowDialogType(type);
    setShowFollowDialog(true);
    setLoadingFollowList(true);
    const list =
      type === 'followers'
        ? await getUserFollowers(targetUser.uid)
        : await getUserFollowing(targetUser.uid);
    setFollowList(list);
    setLoadingFollowList(false);
  };

  const handleFollowToggle = async () => {
    if (!currentUser) {
      toast({
        title: 'Authentication Required',
        description: 'Please sign in to follow users.',
        variant: 'destructive',
      });
      router.push(`/auth/login?redirect=/profile/${username}`);
      return;
    }
    if (!targetUser) return;

    setFollowActionLoading(true);
    try {
      if (isFollowing) {
        const res = await unfollowUser(currentUser.uid, targetUser.uid);
        if (res.success) {
          setIsFollowing(false);
          setTargetUser((prev) =>
            prev ? { ...prev, followersCount: Math.max(0, (prev.followersCount || 1) - 1) } : null
          );
          toast({ title: 'Unfollowed', description: `You unfollowed ${targetUser.displayName}.` });
        } else {
          toast({ variant: 'destructive', title: 'Error', description: res.error });
        }
      } else {
        const res = await followUser(currentUser.uid, targetUser.uid);
        if (res.success) {
          setIsFollowing(true);
          setTargetUser((prev) =>
            prev ? { ...prev, followersCount: (prev.followersCount || 0) + 1 } : null
          );
          toast({
            title: 'Following',
            description: `You are now following ${targetUser.displayName}.`,
          });
        } else {
          toast({ variant: 'destructive', title: 'Error', description: res.error });
        }
      }
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Error', description: err.message || 'Action failed.' });
    } finally {
      setFollowActionLoading(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    toast({ title: 'Link Copied', description: 'Profile URL copied to clipboard.' });
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (authLoading || loadingData) {
    return (
      <div className="min-h-screen bg-[#050507] text-white">
        <div className="h-16 border-b border-white/[0.06] bg-black/70" />
        <main className="mx-auto max-w-6xl p-6 sm:p-8 space-y-6">
          <Skeleton className="h-52 w-full rounded-3xl bg-white/[0.05]" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl bg-white/[0.04]" />
            ))}
          </div>
          <Skeleton className="h-80 w-full rounded-2xl bg-white/[0.04]" />
        </main>
      </div>
    );
  }

  if (!targetUser) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen text-center bg-[#050507] text-white p-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl border border-rose-500/25 bg-rose-500/10 text-rose-400 mb-4">
          <User className="h-7 w-7" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">User Not Found</h2>
        <p className="text-sm text-white/50 mt-2">The profile @{username} does not exist.</p>
        <Button asChild className="mt-6 rounded-xl bg-white text-black hover:bg-white/90 font-semibold">
          <Link href="/">Return Home</Link>
        </Button>
      </div>
    );
  }

  const isSelf = currentUser?.uid === targetUser.uid;
  const memberSince = formatMemberSince(targetUser.createdAt);
  const memberTenure = getMemberTenure(targetUser.createdAt);
  const skills = Array.isArray(targetUser.skills) ? targetUser.skills : [];
  const interests = Array.isArray(targetUser.interests) ? targetUser.interests : [];

  return (
    <div className="min-h-screen bg-[#050507] text-white">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#050507]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-xl text-white/70 hover:bg-white/[0.06] hover:text-white shrink-0"
            >
              <Link href="/" aria-label="Back to home">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <Link href="/" className="flex items-center gap-2.5 min-w-0">
              <MLSCLogo className="h-7 w-7 text-white shrink-0" />
              <span className="text-sm font-semibold tracking-tight text-white truncate">
                @{targetUser.username}
              </span>
            </Link>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyLink}
            className="h-8 rounded-xl border-white/[0.1] bg-[#0B0B0D] text-xs text-white/80 hover:bg-white/[0.06] hover:text-white"
          >
            {copiedLink ? (
              <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="mr-1.5 h-3.5 w-3.5" />
            )}
            {copiedLink ? 'Copied' : 'Share Profile'}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Hero Card */}
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0B0B0D]">
          <div className="relative h-28 sm:h-32 w-full overflow-hidden bg-gradient-to-r from-[#4285F4]/25 via-[#1a1f36] to-emerald-500/20">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(66,133,244,0.35),transparent_50%),radial-gradient(circle_at_85%_30%,rgba(16,185,129,0.22),transparent_45%)]" />
            <div className="absolute right-4 top-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-white/90">
                <Calendar className="h-3 w-3 text-[#669DF6]" />
                Member since {memberSince}
                <span className="text-white/45">· {memberTenure}</span>
              </span>
            </div>
          </div>

          <div className="px-5 sm:px-8 pb-6 sm:pb-7">
            <div className="-mt-14 sm:-mt-16 flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left">
                <Avatar className="h-28 w-28 sm:h-32 sm:w-32 rounded-3xl ring-4 ring-[#0B0B0D] border border-white/15 shadow-2xl shrink-0">
                  <AvatarImage src={targetUser.photoURL} alt={targetUser.displayName} className="object-cover" />
                  <AvatarFallback className="rounded-3xl text-3xl font-bold bg-[#4285F4] text-white">
                    {getInitials(targetUser.displayName)}
                  </AvatarFallback>
                </Avatar>

                <div className="space-y-1.5 pb-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                      {targetUser.displayName}
                    </h1>
                    <Badge className="rounded-full bg-[#4285F4]/15 border border-[#4285F4]/30 text-[#8AB4F8] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                      {ROLE_LABELS[targetUser.role] || targetUser.role}
                    </Badge>
                  </div>
                  <p className="text-xs sm:text-sm text-white/50">
                    @{targetUser.username || 'username'}
                    {targetUser.tagline ? ` · ${targetUser.tagline}` : ''}
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-white/45 pt-1">
                    {targetUser.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-rose-400" />
                        {targetUser.location}
                      </span>
                    )}
                    {(targetUser.branch || targetUser.yearOfStudy) && (
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5 text-[#669DF6]" />
                        {[targetUser.branch, targetUser.yearOfStudy].filter(Boolean).join(' · ')}
                        {targetUser.graduationYear ? ` (${targetUser.graduationYear})` : ''}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center md:justify-end gap-2 shrink-0 pb-1">
                {targetUser.linkedin && (
                  <a
                    href={targetUser.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="LinkedIn"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03] text-white/65 hover:border-[#4285F4]/40 hover:bg-[#4285F4]/10 hover:text-[#8AB4F8] transition-colors"
                  >
                    <Linkedin className="h-4 w-4" />
                  </a>
                )}
                {targetUser.github && (
                  <a
                    href={targetUser.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="GitHub"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03] text-white/65 hover:border-white/25 hover:bg-white/[0.08] hover:text-white transition-colors"
                  >
                    <Github className="h-4 w-4" />
                  </a>
                )}
                {targetUser.portfolio && (
                  <a
                    href={targetUser.portfolio}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Portfolio"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03] text-white/65 hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300 transition-colors"
                  >
                    <Globe className="h-4 w-4" />
                  </a>
                )}

                {isSelf ? (
                  <Button asChild size="sm" className="h-9 rounded-xl bg-white text-black hover:bg-white/90 font-semibold text-xs px-4">
                    <Link href="/profile/me">
                      <PencilLine className="mr-1.5 h-3.5 w-3.5" />
                      Edit My Profile
                    </Link>
                  </Button>
                ) : (
                  <Button
                    onClick={handleFollowToggle}
                    disabled={followActionLoading}
                    size="sm"
                    className={`h-9 rounded-xl px-4 text-xs font-semibold transition-all ${
                      isFollowing
                        ? 'bg-white/[0.05] border border-white/[0.12] text-white hover:bg-white/[0.1]'
                        : 'bg-[#4285F4] text-white hover:bg-[#3367D6]'
                    }`}
                  >
                    {followActionLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isFollowing ? (
                      <>
                        <UserMinus className="mr-1.5 h-3.5 w-3.5" /> Unfollow
                      </>
                    ) : (
                      <>
                        <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Follow
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Public KPI Bento Strip */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 text-left hover:border-emerald-500/30 transition-colors"
          >
            <CalendarCheck className="h-4 w-4 text-emerald-400 mb-2" />
            <p className="text-2xl font-bold text-white tabular-nums">{activity.stats.attended}</p>
            <p className="text-[11px] text-white/45 mt-0.5">Events Attended</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 text-left hover:border-[#4285F4]/30 transition-colors"
          >
            <Calendar className="h-4 w-4 text-[#669DF6] mb-2" />
            <p className="text-2xl font-bold text-white tabular-nums">{activity.stats.totalRegistered}</p>
            <p className="text-[11px] text-white/45 mt-0.5">Registered</p>
          </button>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4">
            <TrendingUp className="h-4 w-4 text-amber-300 mb-2" />
            <p className="text-2xl font-bold text-white tabular-nums">{activity.stats.attendanceRate}%</p>
            <p className="text-[11px] text-white/45 mt-0.5">Attendance Rate</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4">
            <Code2 className="h-4 w-4 text-violet-300 mb-2" />
            <p className="text-2xl font-bold text-white tabular-nums">{targetUser.studyProblemsSolved || 0}</p>
            <p className="text-[11px] text-white/45 mt-0.5">Problems Solved</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4">
            <Coins className="h-4 w-4 text-yellow-300 mb-2" />
            <p className="text-2xl font-bold text-white tabular-nums">{targetUser.coins || 0}</p>
            <p className="text-[11px] text-white/45 mt-0.5">MLSC Coins</p>
          </div>

          <button
            type="button"
            onClick={() => openFollowModal('followers')}
            className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 text-left hover:border-pink-500/30 transition-colors"
          >
            <div className="flex items-center justify-between text-pink-300 mb-2">
              <Users className="h-4 w-4" />
              <span className="text-[10px] text-white/35 tabular-nums">{targetUser.followingCount || 0} flw</span>
            </div>
            <p className="text-2xl font-bold text-white tabular-nums">{targetUser.followersCount || 0}</p>
            <p className="text-[11px] text-white/45 mt-0.5">Followers</p>
          </button>
        </section>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-5">
          <TabsList className="inline-flex h-auto items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-1.5">
            <TabsTrigger
              value="overview"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
            >
              <User className="h-3.5 w-3.5" />
              Overview
            </TabsTrigger>
            <TabsTrigger
              value="events"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
            >
              <CalendarCheck className="h-3.5 w-3.5" />
              Attended Events
              <span className="rounded-full bg-white/[0.08] px-1.5 py-0 text-[10px] tabular-nums">
                {activity.stats.totalRegistered}
              </span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-0 focus-visible:outline-none">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 space-y-5">
                <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-4">
                  <h2 className="text-sm font-semibold text-white">About</h2>
                  <p className="text-sm text-white/65 leading-relaxed">
                    {targetUser.bio || 'No bio added yet.'}
                  </p>

                  {skills.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40">
                        Skills
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full border border-[#4285F4]/25 bg-[#4285F4]/10 px-3 py-1 text-xs font-medium text-[#8AB4F8]"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {interests.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40">
                        Interests
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {interests.map((item) => (
                          <span
                            key={item}
                            className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-white/[0.06] grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-white/40">Member Since</p>
                      <p className="font-semibold text-white mt-0.5">{formatMemberFullDate(targetUser.createdAt)}</p>
                    </div>
                    <div>
                      <p className="text-white/40">Tenure</p>
                      <p className="font-semibold text-emerald-400 mt-0.5">{memberTenure}</p>
                    </div>
                  </div>
                </section>
              </div>

              <div className="lg:col-span-7 space-y-5">
                <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5">
                  <MemberBadges profile={targetUser} activity={activity} />
                </section>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="events" className="mt-0 focus-visible:outline-none">
            <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6">
              <div className="mb-5 pb-4 border-b border-white/[0.06]">
                <h2 className="text-base font-semibold text-white">Event Participation</h2>
                <p className="text-xs text-white/45 mt-0.5">
                  Verified check-ins, upcoming registrations, and track participation.
                </p>
              </div>
              <ProfileEventShowcase activity={activity} isOwner={isSelf} />
            </section>
          </TabsContent>
        </Tabs>
      </main>

      {/* Followers / Following Dialog */}
      <Dialog open={showFollowDialog} onOpenChange={setShowFollowDialog}>
        <DialogContent className="rounded-2xl border border-white/[0.1] bg-[#0B0B0D] text-white p-6 max-w-md">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-lg font-semibold flex items-center gap-2 text-white">
              <Users className="h-5 w-5 text-[#4285F4]" />
              {followDialogType === 'followers' ? 'Followers' : 'Following'}
            </DialogTitle>
          </DialogHeader>

          {loadingFollowList ? (
            <div className="flex justify-center p-8">
              <Loader2 className="h-6 w-6 animate-spin text-[#4285F4]" />
            </div>
          ) : followList.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-white/[0.1] rounded-2xl">
              <p className="text-white/45 text-xs">No users found.</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[320px] overflow-y-auto">
              {followList.map((userObj) => (
                <Link
                  key={userObj.uid}
                  href={`/profile/${userObj.username}`}
                  onClick={() => setShowFollowDialog(false)}
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/[0.05] transition-colors"
                >
                  <Avatar className="h-10 w-10 border border-white/10">
                    <AvatarImage src={userObj.photoURL} alt={userObj.displayName} />
                    <AvatarFallback className="font-semibold bg-[#4285F4] text-white">
                      {getInitials(userObj.displayName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-white truncate">{userObj.displayName}</p>
                    <p className="text-[11px] text-white/45 truncate">@{userObj.username}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
