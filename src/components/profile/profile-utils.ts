import type { UserProfile } from '@/types/user';

export function formatMemberSince(createdAt?: string): string {
  if (!createdAt) return 'Recently joined';
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return 'Recently joined';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export function formatMemberFullDate(createdAt?: string): string {
  if (!createdAt) return 'Unknown';
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getMemberTenure(createdAt?: string): string {
  if (!createdAt) return 'New Member';
  const start = new Date(createdAt);
  if (Number.isNaN(start.getTime())) return 'New Member';
  const now = new Date();
  const diffDays = Math.max(0, Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  if (diffDays < 7) return diffDays <= 1 ? 'Joined today' : `${diffDays} days`;
  if (diffDays < 30) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  }
  const months = Math.floor(diffDays / 30.44);
  if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'}`;
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (remMonths === 0) return `${years} ${years === 1 ? 'year' : 'years'}`;
  return `${years}y ${remMonths}m`;
}

export interface ProfileCompleteness {
  percent: number;
  completedCount: number;
  totalCount: number;
  missing: { key: string; label: string }[];
}

export function computeProfileCompleteness(profile: UserProfile): ProfileCompleteness {
  const checks = [
    { key: 'photoURL', label: 'Profile Photo', done: Boolean(profile.photoURL?.trim()) },
    { key: 'tagline', label: 'Headline / Tagline', done: Boolean(profile.tagline?.trim()) },
    { key: 'bio', label: 'Bio', done: Boolean(profile.bio?.trim() && profile.bio.trim().length >= 15) },
    { key: 'academic', label: 'Branch & Year', done: Boolean(profile.branch?.trim() && profile.yearOfStudy?.trim()) },
    { key: 'rollNo', label: 'Roll Number', done: Boolean(profile.rollNo?.trim()) },
    { key: 'skills', label: 'Skills (1+)', done: Boolean(profile.skills && profile.skills.length > 0) },
    { key: 'interests', label: 'Interests (1+)', done: Boolean(profile.interests && profile.interests.length > 0) },
    {
      key: 'social',
      label: 'Social Link',
      done: Boolean(profile.linkedin?.trim() || profile.github?.trim() || profile.portfolio?.trim()),
    },
  ];

  const completedCount = checks.filter((c) => c.done).length;
  const percent = Math.round((completedCount / checks.length) * 100);
  const missing = checks.filter((c) => !c.done).map(({ key, label }) => ({ key, label }));

  return { percent, completedCount, totalCount: checks.length, missing };
}

export function getInitials(name?: string): string {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return parts[0].slice(0, 2).toUpperCase();
}

export const SUGGESTED_SKILLS = [
  'React',
  'Next.js',
  'TypeScript',
  'Python',
  'Java',
  'C++',
  'Node.js',
  'Azure',
  'Firebase',
  'Docker',
  'Machine Learning',
  'UI/UX Design',
  'SQL',
  'Git',
];

export const SUGGESTED_INTERESTS = [
  'AI / ML',
  'Web Development',
  'Cloud Computing',
  'Cybersecurity',
  'Open Source',
  'App Development',
  'Data Science',
  'Competitive Coding',
  'UI/UX & Product',
  'DevOps',
  'Blockchain',
  'IoT',
];

export const BRANCH_OPTIONS = [
  'AIML',
  'CAI',
  'CIVIL',
  'CSDS',
  'CSE',
  'CST',
  'ECE',
  'ECT',
  'EEE',
  'IT',
  'MECH',
];

export const YEAR_OPTIONS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Alumni'];
