'use client';

import { useAuth } from '@/lib/auth-context';
import {
  getUserProfile,
  updateUserProfile,
  getUserFollowers,
  getUserFollowing,
  changeUsername,
} from '@/lib/user-service';
import {
  getProfileEventActivity,
  type ProfileActivityResult,
} from '@/app/actions/profile-actions';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useToast } from '@/hooks/use-toast';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import type { UserProfile } from '@/types/user';
import { ROLE_LABELS } from '@/lib/roles';

import { MLSCLogo } from '@/components/icons';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupText,
  InputGroupTextarea,
} from '@/components/ui/input-group';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CalendarCheck,
  Check,
  Code2,
  Coins,
  Copy,
  ExternalLink,
  Github,
  Globe,
  GraduationCap,
  IdCard,
  Linkedin,
  Loader2,
  MapPin,
  MessageSquare,
  PencilLine,
  Phone,
  Settings,
  Sparkles,
  TrendingUp,
  Upload,
  User,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { ProfileEventShowcase } from '@/components/profile/profile-event-showcase';
import { MemberBadges } from '@/components/profile/member-badges';
import { ChipInput } from '@/components/profile/chip-input';
import {
  BRANCH_OPTIONS,
  SUGGESTED_INTERESTS,
  SUGGESTED_SKILLS,
  YEAR_OPTIONS,
  computeProfileCompleteness,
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

const optionalUrl = z
  .string()
  .trim()
  .url('Please enter a valid URL (include https://).')
  .optional()
  .or(z.literal(''));

const profileSchema = z.object({
  displayName: z.string().min(2, 'Name must be at least 2 characters.'),
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters.')
    .max(15, 'Username must be under 15 characters.')
    .regex(/^[a-z0-9_]+$/, 'Only lowercase letters, numbers, and underscores are allowed.'),
  tagline: z.string().max(80, 'Tagline must be under 80 characters.').optional(),
  bio: z.string().max(300, 'Bio must be under 300 characters.').optional(),
  location: z.string().max(60, 'Location must be under 60 characters.').optional(),
  phone: z.string().max(20, 'Phone number is too long.').optional(),
  rollNo: z.string().max(24).optional(),
  branch: z.string().optional(),
  yearOfStudy: z.string().optional(),
  graduationYear: z.string().max(4).optional(),
  linkedin: optionalUrl,
  github: optionalUrl,
  portfolio: optionalUrl,
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function UserProfilePage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activity, setActivity] = useState<ProfileActivityResult>(EMPTY_ACTIVITY);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [copiedLink, setCopiedLink] = useState(false);

  // Interactive chips state
  const [skills, setSkills] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);

  // Dialog lists state
  const [showFollowDialog, setShowFollowDialog] = useState(false);
  const [followDialogType, setFollowDialogType] = useState<'followers' | 'following'>('followers');
  const [followList, setFollowList] = useState<any[]>([]);
  const [loadingFollowList, setLoadingFollowList] = useState(false);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: '',
      username: '',
      tagline: '',
      bio: '',
      location: '',
      phone: '',
      rollNo: '',
      branch: '',
      yearOfStudy: '',
      graduationYear: '',
      linkedin: '',
      github: '',
      portfolio: '',
    },
  });

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/auth/login');
      return;
    }
    if (user) {
      (async () => {
        const [p, act] = await Promise.all([
          getUserProfile(user.uid),
          getProfileEventActivity({ uid: user.uid, email: user.email || undefined }),
        ]);
        if (p) {
          setProfile(p);
          setEmailNotifications(p.emailNotifications);
          setSkills(Array.isArray(p.skills) ? p.skills : []);
          setInterests(Array.isArray(p.interests) ? p.interests : []);
          form.reset({
            displayName: p.displayName || '',
            username: p.username || '',
            tagline: p.tagline || '',
            bio: p.bio || '',
            location: p.location || '',
            phone: p.phone || '',
            rollNo: p.rollNo || '',
            branch: p.branch || '',
            yearOfStudy: p.yearOfStudy || '',
            graduationYear: p.graduationYear || '',
            linkedin: p.linkedin || '',
            github: p.github || '',
            portfolio: p.portfolio || '',
          });
        }
        setActivity(act);
        setLoadingProfile(false);
      })();
    }
  }, [user, authLoading, router, form]);

  const openFollowModal = async (type: 'followers' | 'following') => {
    if (!user) return;
    setFollowDialogType(type);
    setShowFollowDialog(true);
    setLoadingFollowList(true);
    const list =
      type === 'followers'
        ? await getUserFollowers(user.uid)
        : await getUserFollowing(user.uid);
    setFollowList(list);
    setLoadingFollowList(false);
  };

  const handleCopyProfileLink = () => {
    if (!profile?.username) return;
    const url = `${window.location.origin}/profile/${profile.username}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    toast({ title: 'Link Copied', description: 'Public profile link copied to clipboard.' });
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const onSubmit = async (values: ProfileFormValues) => {
    if (!user || !profile) return;
    setIsSubmitting(true);

    try {
      if (values.username !== profile.username) {
        const userResult = await changeUsername(user.uid, values.username);
        if (!userResult.success) {
          toast({
            variant: 'destructive',
            title: 'Username Error',
            description: userResult.error,
          });
          setIsSubmitting(false);
          return;
        }
      }

      const payload = {
        ...values,
        skills,
        interests,
      };

      const result = await updateUserProfile(user.uid, payload);
      if (result.success) {
        setProfile((prev) => (prev ? { ...prev, ...payload } : prev));
        toast({ title: 'Profile Saved', description: 'Your profile changes are now live.' });
      } else {
        throw new Error(result.error);
      }
    } catch (err: any) {
      const { logClientError } = await import('@/lib/error-logger');
      await logClientError(
        'Failed to update user profile details',
        err,
        'UserProfileMePage',
        user.email || 'unknown'
      );
      toast({
        variant: 'destructive',
        title: 'Error',
        description: err.message || 'Something went wrong.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setIsUploadingImage(true);
    try {
      const storageRef = ref(storage, `user-profiles/${user.uid}`);
      await uploadBytes(storageRef, file, { contentType: file.type });
      const url = await getDownloadURL(storageRef);
      await updateUserProfile(user.uid, { photoURL: url });
      setProfile((prev) => (prev ? { ...prev, photoURL: url } : prev));
      toast({ title: 'Photo Updated', description: 'Your profile photo has been changed.' });
    } catch (err: any) {
      const { logClientError } = await import('@/lib/error-logger');
      await logClientError(
        'Failed to upload profile picture to storage',
        err,
        'UserProfileMePage',
        user.email || 'unknown'
      );
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: 'Could not upload image.',
      });
    }
    setIsUploadingImage(false);
  };

  const handleNotificationToggle = async (checked: boolean) => {
    if (!user) return;
    setEmailNotifications(checked);
    await updateUserProfile(user.uid, { emailNotifications: checked });
    toast({
      title: checked ? 'Notifications Enabled' : 'Notifications Paused',
      description: checked
        ? 'You will receive event updates and announcements.'
        : 'Email announcements have been turned off.',
    });
  };

  if (authLoading || loadingProfile) {
    return (
      <div className="min-h-screen bg-[#050507] text-white">
        <div className="h-16 border-b border-white/[0.06] bg-black/70 backdrop-blur-xl" />
        <main className="mx-auto max-w-6xl p-6 sm:p-8 space-y-6">
          <Skeleton className="h-56 w-full rounded-3xl bg-white/[0.05]" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl bg-white/[0.04]" />
            ))}
          </div>
          <Skeleton className="h-96 w-full rounded-2xl bg-white/[0.04]" />
        </main>
      </div>
    );
  }

  if (!user || !profile) return null;

  const completeness = computeProfileCompleteness({
    ...profile,
    skills,
    interests,
  });
  const memberSince = formatMemberSince(profile.createdAt);
  const memberTenure = getMemberTenure(profile.createdAt);
  const attendedPreview = activity.events.filter((e) => e.checkedIn).slice(0, 3);
  const fallbackEventsPreview = attendedPreview.length > 0 ? attendedPreview : activity.events.slice(0, 3);

  return (
    <div className="min-h-screen bg-[#050507] text-white">
      {/* Sticky Top Header */}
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
                My Profile
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {profile.username && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyProfileLink}
                  className="h-8 rounded-xl border-white/[0.1] bg-[#0B0B0D] text-xs text-white/80 hover:bg-white/[0.06] hover:text-white"
                >
                  {copiedLink ? (
                    <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">{copiedLink ? 'Copied' : 'Share'}</span>
                </Button>
                <Button
                  asChild
                  size="sm"
                  className="h-8 rounded-xl bg-[#4285F4]/15 border border-[#4285F4]/30 text-xs font-medium text-[#8AB4F8] hover:bg-[#4285F4]/25 hover:text-white"
                >
                  <Link href={`/profile/${profile.username}`} target="_blank">
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Public View</span>
                    <span className="sm:hidden">Public</span>
                  </Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Hero Profile Card */}
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0B0B0D]">
          {/* Ambient Banner Gradient */}
          <div className="relative h-28 sm:h-32 w-full overflow-hidden bg-gradient-to-r from-[#4285F4]/25 via-[#1a1f36] to-emerald-500/20">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_50%,rgba(66,133,244,0.35),transparent_50%),radial-gradient(circle_at_85%_30%,rgba(16,185,129,0.22),transparent_45%)]" />
            <div className="absolute right-4 top-4 flex items-center gap-2">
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
                {/* Avatar with Upload Overlay */}
                <div className="relative group shrink-0">
                  <Avatar className="h-28 w-28 sm:h-32 sm:w-32 rounded-3xl ring-4 ring-[#0B0B0D] border border-white/15 shadow-2xl">
                    <AvatarImage src={profile.photoURL} alt={profile.displayName} className="object-cover" />
                    <AvatarFallback className="rounded-3xl text-3xl font-bold bg-[#4285F4] text-white">
                      {getInitials(profile.displayName)}
                    </AvatarFallback>
                  </Avatar>
                  <label className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/65 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer backdrop-blur-sm">
                    {isUploadingImage ? (
                      <Loader2 className="h-6 w-6 animate-spin text-white" />
                    ) : (
                      <>
                        <Upload className="h-5 w-5 text-white" />
                        <span className="text-[10px] font-medium text-white/90">Change</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                      disabled={isUploadingImage}
                    />
                  </label>
                </div>

                <div className="space-y-1.5 pb-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                      {profile.displayName}
                    </h1>
                    <Badge className="rounded-full bg-[#4285F4]/15 border border-[#4285F4]/30 text-[#8AB4F8] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider hover:bg-[#4285F4]/20">
                      {ROLE_LABELS[profile.role] || profile.role}
                    </Badge>
                  </div>
                  <p className="text-xs sm:text-sm text-white/50">
                    @{profile.username || 'username'}
                    {profile.tagline ? ` · ${profile.tagline}` : ''}
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-xs text-white/45 pt-1">
                    {profile.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-rose-400" />
                        {profile.location}
                      </span>
                    )}
                    {(profile.branch || profile.yearOfStudy) && (
                      <span className="inline-flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5 text-[#669DF6]" />
                        {[profile.branch, profile.yearOfStudy].filter(Boolean).join(' · ')}
                        {profile.graduationYear ? ` (${profile.graduationYear})` : ''}
                      </span>
                    )}
                    <span className="text-white/35 hidden md:inline">{profile.email}</span>
                  </div>
                </div>
              </div>

              {/* Social Links & Quick Edit */}
              <div className="flex items-center justify-center md:justify-end gap-2 shrink-0 pb-1">
                {profile.linkedin && (
                  <a
                    href={profile.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="LinkedIn"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03] text-white/65 hover:border-[#4285F4]/40 hover:bg-[#4285F4]/10 hover:text-[#8AB4F8] transition-colors"
                  >
                    <Linkedin className="h-4 w-4" />
                  </a>
                )}
                {profile.github && (
                  <a
                    href={profile.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="GitHub"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03] text-white/65 hover:border-white/25 hover:bg-white/[0.08] hover:text-white transition-colors"
                  >
                    <Github className="h-4 w-4" />
                  </a>
                )}
                {profile.portfolio && (
                  <a
                    href={profile.portfolio}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Portfolio"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03] text-white/65 hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-300 transition-colors"
                  >
                    <Globe className="h-4 w-4" />
                  </a>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setActiveTab('edit')}
                  className="h-9 rounded-xl bg-white text-black hover:bg-white/90 font-semibold text-xs px-4"
                >
                  <PencilLine className="mr-1.5 h-3.5 w-3.5" />
                  Edit Profile
                </Button>
              </div>
            </div>

            {/* Profile Completeness Bar */}
            {completeness.percent < 100 && (
              <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#050507] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white/80 inline-flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#669DF6]" />
                      Profile Strength
                    </span>
                    <span className="font-semibold text-[#8AB4F8] tabular-nums">
                      {completeness.percent}% ({completeness.completedCount}/{completeness.totalCount})
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#4285F4] to-emerald-400 transition-all duration-500"
                      style={{ width: `${completeness.percent}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {completeness.missing.slice(0, 4).map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => setActiveTab('edit')}
                        className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[10px] text-white/50 hover:border-[#4285F4]/40 hover:text-[#8AB4F8] transition-colors"
                      >
                        + Add {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Interactive KPI Bento Strip */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 text-left transition-all hover:border-emerald-500/30 hover:bg-white/[0.03]"
          >
            <div className="flex items-center justify-between text-emerald-400 mb-2">
              <CalendarCheck className="h-4 w-4" />
              <ArrowUpRight className="h-3.5 w-3.5 text-white/25" />
            </div>
            <p className="text-2xl font-bold text-white tabular-nums">{activity.stats.attended}</p>
            <p className="text-[11px] text-white/45 mt-0.5">Events Attended</p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 text-left transition-all hover:border-[#4285F4]/30 hover:bg-white/[0.03]"
          >
            <div className="flex items-center justify-between text-[#669DF6] mb-2">
              <Calendar className="h-4 w-4" />
              <ArrowUpRight className="h-3.5 w-3.5 text-white/25" />
            </div>
            <p className="text-2xl font-bold text-white tabular-nums">{activity.stats.totalRegistered}</p>
            <p className="text-[11px] text-white/45 mt-0.5">Registered</p>
          </button>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4">
            <div className="flex items-center justify-between text-amber-300 mb-2">
              <TrendingUp className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-white tabular-nums">{activity.stats.attendanceRate}%</p>
            <p className="text-[11px] text-white/45 mt-0.5">Attendance Rate</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4">
            <div className="flex items-center justify-between text-violet-300 mb-2">
              <Code2 className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-white tabular-nums">{profile.studyProblemsSolved || 0}</p>
            <p className="text-[11px] text-white/45 mt-0.5">Problems Solved</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4">
            <div className="flex items-center justify-between text-yellow-300 mb-2">
              <Coins className="h-4 w-4" />
            </div>
            <p className="text-2xl font-bold text-white tabular-nums">{profile.coins || 0}</p>
            <p className="text-[11px] text-white/45 mt-0.5">MLSC Coins</p>
          </div>

          <button
            type="button"
            onClick={() => openFollowModal('followers')}
            className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-4 text-left transition-all hover:border-pink-500/30 hover:bg-white/[0.03]"
          >
            <div className="flex items-center justify-between text-pink-300 mb-2">
              <Users className="h-4 w-4" />
              <span className="text-[10px] text-white/35 tabular-nums">{profile.followingCount || 0} flw</span>
            </div>
            <p className="text-2xl font-bold text-white tabular-nums">{profile.followersCount || 0}</p>
            <p className="text-[11px] text-white/45 mt-0.5">Followers</p>
          </button>
        </section>

        {/* Main Tabbed Workspace */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-5">
          <div className="overflow-x-auto pb-1 -mx-1 px-1">
            <TabsList className="inline-flex h-auto w-full sm:w-auto min-w-max items-center gap-1 rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-1.5">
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
                Events & Activity
                <span className="rounded-full bg-white/[0.08] px-1.5 py-0 text-[10px] tabular-nums">
                  {activity.stats.totalRegistered}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="edit"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
              >
                <PencilLine className="h-3.5 w-3.5" />
                Edit Profile
              </TabsTrigger>
              <TabsTrigger
                value="settings"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white/55 data-[state=active]:bg-[#4285F4]/15 data-[state=active]:text-[#8AB4F8] data-[state=active]:shadow-[inset_0_0_0_1px_rgba(66,133,244,0.3)] hover:text-white/85"
              >
                <Settings className="h-3.5 w-3.5" />
                Settings
              </TabsTrigger>
            </TabsList>
          </div>

          {/* ── OVERVIEW TAB ── */}
          <TabsContent value="overview" className="mt-0 space-y-6 focus-visible:outline-none">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Column */}
              <div className="lg:col-span-5 space-y-5">
                {/* About */}
                <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-4">
                  <h2 className="text-sm font-semibold text-white">About</h2>
                  <p className="text-sm text-white/65 leading-relaxed">
                    {profile.bio ||
                      'Add a short bio so fellow community members know what you are building and learning.'}
                  </p>

                  {/* Skills */}
                  <div className="pt-2 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40">
                      Skills
                    </p>
                    {skills.length > 0 ? (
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
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveTab('edit')}
                        className="text-xs text-[#669DF6] hover:underline"
                      >
                        + Add your skills
                      </button>
                    )}
                  </div>

                  {/* Interests */}
                  <div className="pt-2 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-white/40">
                      Interests
                    </p>
                    {interests.length > 0 ? (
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
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveTab('edit')}
                        className="text-xs text-emerald-400 hover:underline"
                      >
                        + Pick your tracks & interests
                      </button>
                    )}
                  </div>
                </section>

                {/* Academic & Contact Snapshot (Private to owner) */}
                <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white">Member Card</h2>
                    <span className="text-[10px] rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-white/45">
                      Private fields visible only to you
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-white/[0.06] bg-[#050507] p-3">
                      <p className="text-white/40 mb-1 flex items-center gap-1.5">
                        <IdCard className="h-3 w-3" /> Roll Number
                      </p>
                      <p className="font-semibold text-white">{profile.rollNo || 'Not set'}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-[#050507] p-3">
                      <p className="text-white/40 mb-1 flex items-center gap-1.5">
                        <GraduationCap className="h-3 w-3" /> Branch / Year
                      </p>
                      <p className="font-semibold text-white truncate">
                        {[profile.branch, profile.yearOfStudy].filter(Boolean).join(' · ') || 'Not set'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-[#050507] p-3">
                      <p className="text-white/40 mb-1 flex items-center gap-1.5">
                        <Calendar className="h-3 w-3" /> Member Since
                      </p>
                      <p className="font-semibold text-white">{formatMemberFullDate(profile.createdAt)}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-[#050507] p-3">
                      <p className="text-white/40 mb-1 flex items-center gap-1.5">
                        <Phone className="h-3 w-3" /> Phone
                      </p>
                      <p className="font-semibold text-white">{profile.phone || 'Not set'}</p>
                    </div>
                  </div>
                </section>

                {/* Community CTA */}
                <section className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] p-5 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-emerald-300 flex items-center gap-1.5">
                      <MessageSquare className="h-4 w-4" /> Community Discussions
                    </h3>
                    <p className="text-xs text-white/55">
                      Share wins, ask questions, and connect with peers.
                    </p>
                  </div>
                  <Button
                    asChild
                    size="sm"
                    className="rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/30 shrink-0"
                  >
                    <Link href="/community">Join</Link>
                  </Button>
                </section>
              </div>

              {/* Right Column */}
              <div className="lg:col-span-7 space-y-5">
                {/* Recent Attended / Registered Preview */}
                <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white">
                      {attendedPreview.length > 0 ? 'Recently Attended Events' : 'Your Events'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('events')}
                      className="text-xs font-medium text-[#669DF6] hover:text-[#8AB4F8] inline-flex items-center gap-1"
                    >
                      View all ({activity.stats.totalRegistered})
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {fallbackEventsPreview.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#050507] p-8 text-center">
                      <p className="text-xs text-white/50 mb-3">No events registered yet.</p>
                      <Button asChild size="sm" className="rounded-xl bg-[#4285F4] text-white hover:bg-[#3367D6]">
                        <Link href="/events">Browse Events</Link>
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {fallbackEventsPreview.map((ev) => (
                        <Link
                          key={ev.eventId}
                          href={`/events/${ev.eventId}`}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#050507] p-3.5 hover:border-white/[0.16] transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">{ev.eventTitle}</p>
                            <p className="text-[11px] text-white/45 mt-0.5">
                              {ev.category} ·{' '}
                              {ev.eventDate && !Number.isNaN(new Date(ev.eventDate).getTime())
                                ? new Date(ev.eventDate).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                  })
                                : 'Date TBA'}
                            </p>
                          </div>
                          <Badge
                            variant="outline"
                            className={
                              ev.checkedIn
                                ? 'rounded-full border-emerald-500/30 bg-emerald-500/15 text-emerald-300 text-[10px]'
                                : 'rounded-full border-[#4285F4]/30 bg-[#4285F4]/15 text-[#8AB4F8] text-[10px]'
                            }
                          >
                            {ev.checkedIn ? 'Attended' : ev.status === 'upcoming' ? 'Upcoming' : 'Registered'}
                          </Badge>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>

                {/* Achievements */}
                <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5">
                  <MemberBadges profile={{ ...profile, skills, interests }} activity={activity} />
                </section>
              </div>
            </div>
          </TabsContent>

          {/* ── EVENTS & ACTIVITY TAB ── */}
          <TabsContent value="events" className="mt-0 focus-visible:outline-none">
            <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6">
              <div className="mb-5 pb-4 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">Attended & Registered Events</h2>
                  <p className="text-xs text-white/45 mt-0.5">
                    Live attendance status synced from event check-ins across all MLSC sessions.
                  </p>
                </div>
                <Button asChild variant="outline" size="sm" className="rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white/80 hover:bg-white/[0.06]">
                  <Link href="/events">
                    Explore Upcoming
                    <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
              <ProfileEventShowcase activity={activity} isOwner />
            </section>
          </TabsContent>

          {/* ── EDIT PROFILE TAB ── */}
          <TabsContent value="edit" className="mt-0 focus-visible:outline-none">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Identity */}
                <section className="lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6 space-y-5">
                  <div className="border-b border-white/[0.06] pb-3.5">
                    <h2 className="text-sm font-semibold text-white">Identity & Bio</h2>
                    <p className="text-xs text-white/45 mt-0.5">
                      Displayed on your public profile and community posts.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="displayName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs text-white/70">Display Name *</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="Your full name"
                              className="h-10 rounded-xl border-white/[0.1] bg-[#050507] text-white placeholder:text-white/30"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs text-white/70">Username *</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="unique_handle"
                              className="h-10 rounded-xl border-white/[0.1] bg-[#050507] text-white placeholder:text-white/30"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="tagline"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs text-white/70">Headline / Tagline</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="e.g. Full-Stack Builder · AI & Cloud Enthusiast"
                            className="h-10 rounded-xl border-white/[0.1] bg-[#050507] text-white placeholder:text-white/30"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="bio"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs text-white/70">Bio</FormLabel>
                        <FormControl>
                          <InputGroup className="rounded-xl bg-[#050507] border-white/[0.1]">
                            <InputGroupTextarea
                              {...field}
                              rows={4}
                              placeholder="Tell the community what you're building, learning, or passionate about..."
                              className="min-h-24 text-sm text-white placeholder:text-white/30 focus-visible:ring-0"
                            />
                            <InputGroupAddon align="block-end" className="border-white/[0.08] bg-white/[0.02]">
                              <InputGroupText className="tabular-nums text-[11px] text-white/40">
                                {(field.value || '').length}/300
                              </InputGroupText>
                            </InputGroupAddon>
                          </InputGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Interactive Skills */}
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-medium text-white/70">Skills & Tech Stack</p>
                    <ChipInput
                      values={skills}
                      onChange={setSkills}
                      suggestions={SUGGESTED_SKILLS}
                      placeholder="Add a skill (e.g. React, Python, Azure)..."
                      accent="blue"
                    />
                  </div>

                  {/* Interactive Interests */}
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-medium text-white/70">Interests & Tracks</p>
                    <ChipInput
                      values={interests}
                      onChange={setInterests}
                      suggestions={SUGGESTED_INTERESTS}
                      placeholder="Add a track (e.g. AI / ML, Open Source)..."
                      accent="emerald"
                    />
                  </div>
                </section>

                {/* Academic & Social */}
                <div className="lg:col-span-5 space-y-5">
                  <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6 space-y-4">
                    <div className="border-b border-white/[0.06] pb-3.5">
                      <h2 className="text-sm font-semibold text-white">Academic & Location</h2>
                      <p className="text-xs text-white/45 mt-0.5">
                        Roll number and phone remain private to you and event admins.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <FormField
                        control={form.control}
                        name="rollNo"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs text-white/70">Roll Number</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                placeholder="23A81A0501"
                                className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white placeholder:text-white/30"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="graduationYear"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs text-white/70">Class Of</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                placeholder="2027"
                                className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white placeholder:text-white/30"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <FormField
                        control={form.control}
                        name="branch"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs text-white/70">Branch</FormLabel>
                            <Select value={field.value || ''} onValueChange={field.onChange}>
                              <FormControl>
                                <SelectTrigger className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white">
                                  <SelectValue placeholder="Select branch" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="bg-[#0B0B0D] border-white/[0.1] text-white">
                                {BRANCH_OPTIONS.map((b) => (
                                  <SelectItem key={b} value={b}>
                                    {b}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="yearOfStudy"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs text-white/70">Year</FormLabel>
                            <Select value={field.value || ''} onValueChange={field.onChange}>
                              <FormControl>
                                <SelectTrigger className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white">
                                  <SelectValue placeholder="Select year" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent className="bg-[#0B0B0D] border-white/[0.1] text-white">
                                {YEAR_OPTIONS.map((y) => (
                                  <SelectItem key={y} value={y}>
                                    {y}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3.5">
                      <FormField
                        control={form.control}
                        name="location"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs text-white/70">Location</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                placeholder="Tirupati, India"
                                className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white placeholder:text-white/30"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs text-white/70">Phone (Private)</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                placeholder="+91 98765 43210"
                                className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white placeholder:text-white/30"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </section>

                  <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6 space-y-4">
                    <div className="border-b border-white/[0.06] pb-3.5">
                      <h2 className="text-sm font-semibold text-white">Social Links</h2>
                    </div>

                    <FormField
                      control={form.control}
                      name="linkedin"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs text-white/70 flex items-center gap-1.5">
                            <Linkedin className="h-3.5 w-3.5 text-[#669DF6]" /> LinkedIn
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="https://linkedin.com/in/username"
                              className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white placeholder:text-white/30"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="github"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs text-white/70 flex items-center gap-1.5">
                            <Github className="h-3.5 w-3.5 text-white/75" /> GitHub
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="https://github.com/username"
                              className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white placeholder:text-white/30"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="portfolio"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs text-white/70 flex items-center gap-1.5">
                            <Globe className="h-3.5 w-3.5 text-emerald-400" /> Portfolio / Website
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              placeholder="https://yourwebsite.dev"
                              className="h-9 rounded-xl border-white/[0.1] bg-[#050507] text-xs text-white placeholder:text-white/30"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </section>

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-11 rounded-xl bg-[#4285F4] text-white font-semibold text-sm hover:bg-[#3367D6]"
                  >
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Profile Changes
                  </Button>
                </div>
              </form>
            </Form>
          </TabsContent>

          {/* ── SETTINGS TAB ── */}
          <TabsContent value="settings" className="mt-0 focus-visible:outline-none">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6 space-y-5">
                <h2 className="text-sm font-semibold text-white">Preferences</h2>
                <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#050507] p-4">
                  <div>
                    <p className="text-sm font-medium text-white">Email Notifications</p>
                    <p className="text-xs text-white/45 mt-0.5">
                      Receive event reminders and chapter announcements.
                    </p>
                  </div>
                  <Switch
                    checked={emailNotifications}
                    onCheckedChange={handleNotificationToggle}
                    className="data-[state=checked]:bg-emerald-500"
                  />
                </div>
                {profile.username && (
                  <div className="rounded-xl border border-white/[0.06] bg-[#050507] p-4 space-y-3">
                    <p className="text-xs font-medium text-white/75">Public Profile URL</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 truncate rounded-lg border border-white/[0.08] bg-black px-3 py-2 text-xs text-white/70">
                        /profile/{profile.username}
                      </code>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCopyProfileLink}
                        className="rounded-lg border-white/[0.1] bg-white/[0.04] text-xs text-white hover:bg-white/[0.08]"
                      >
                        {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      </Button>
                    </div>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-white/[0.08] bg-[#0B0B0D] p-5 sm:p-6 space-y-4">
                <h2 className="text-sm font-semibold text-white">Account Metadata</h2>
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                    <span className="text-white/45">Member Since</span>
                    <span className="font-medium text-white">{formatMemberFullDate(profile.createdAt)}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                    <span className="text-white/45">Tenure</span>
                    <span className="font-medium text-emerald-400">{memberTenure}</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-white/[0.06]">
                    <span className="text-white/45">Last Updated</span>
                    <span className="font-medium text-white">
                      {profile.updatedAt ? formatMemberFullDate(profile.updatedAt) : 'Not updated yet'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-white/45">Role</span>
                    <Badge className="rounded-full bg-[#4285F4]/15 border border-[#4285F4]/30 text-[#8AB4F8] text-[10px]">
                      {ROLE_LABELS[profile.role] || profile.role}
                    </Badge>
                  </div>
                </div>
              </section>
            </div>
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
