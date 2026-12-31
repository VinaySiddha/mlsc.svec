import type { Role } from '@/lib/roles';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: Role;
  domain?: string | null;
  username?: string;
  tagline?: string;
  location?: string;
  phone?: string;
  followersCount?: number;
  followingCount?: number;
  coins?: number;
  studyProblemsSolved?: number;
  bio?: string;
  rollNo?: string;
  branch?: string;
  yearOfStudy?: string;
  graduationYear?: string;
  skills?: string[];
  interests?: string[];
  linkedin?: string;
  github?: string;
  portfolio?: string;
  emailNotifications: boolean;
  disabled: boolean;
  createdAt: string;
  updatedAt?: string;
}
