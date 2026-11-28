import { WORD_BOTS } from '../data/bots';
import {
  ActiveGameSession,
  Club,
  CommunityPost,
  MatchRecord,
  ModerationState,
  NotificationItem,
  PlayerProfile,
  ThemeSettings,
  Tournament,
} from '../types/game';

export interface StoredAccountData {
  id: string;
  username: string;
  passwordHash: string;
  createdAt: string;
  profile: PlayerProfile;
  moderation: ModerationState;
  matches: MatchRecord[];
  notifications: NotificationItem[];
  theme: ThemeSettings;
  activeGame?: ActiveGameSession | null;
}

export interface AuthValidationResult {
  valid: boolean;
  available: boolean;
  error: string | null;
}

const USERNAME_REGEX = /^[A-Za-z0-9_]{2,16}$/;

export function hashLocalPassword(password: string): string {
  // Deterministic lightweight client-side hash for local multi-account switching
  let h = 2166136261;
  for (let i = 0; i < password.length; i += 1) {
    h ^= password.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `wd_${(h >>> 0).toString(16)}`;
}

export function validateUsernameFormat(raw: string): {
  valid: boolean;
  error: string | null;
} {
  if (!raw) {
    return { valid: false, error: 'Username is required (2–16 characters).' };
  }
  if (raw.length < 2) {
    return { valid: false, error: 'Username must be at least 2 characters.' };
  }
  if (raw.length > 16) {
    return { valid: false, error: 'Username cannot exceed 16 characters.' };
  }
  if (!USERNAME_REGEX.test(raw)) {
    return {
      valid: false,
      error: 'Only letters, numbers, and underscores (_) are allowed.',
    };
  }
  return { valid: true, error: null };
}

export function getReservedUsernames(): Set<string> {
  const reserved = new Set<string>();

  for (const bot of WORD_BOTS) {
    reserved.add(bot.name.toLowerCase());
    reserved.add(bot.name.replace(/\s+/g, '').toLowerCase());
    reserved.add(bot.name.replace(/\s+/g, '_').toLowerCase());
  }

  return reserved;
}

export function checkUsernameAvailability(
  rawUsername: string,
  existingAccountNames: string[],
  currentUsername?: string
): AuthValidationResult {
  const trimmed = rawUsername.trim();
  if (rawUsername !== trimmed) {
    return {
      valid: false,
      available: false,
      error: 'Only letters, numbers, and underscores (_) are allowed.',
    };
  }

  const formatCheck = validateUsernameFormat(trimmed);
  if (!formatCheck.valid) {
    return {
      valid: false,
      available: false,
      error: formatCheck.error,
    };
  }

  const lower = trimmed.toLowerCase();
  const currentLower = currentUsername?.trim().toLowerCase();
  if (currentLower && lower === currentLower) {
    return { valid: true, available: true, error: null };
  }

  const reserved = getReservedUsernames();
  if (reserved.has(lower)) {
    return {
      valid: true,
      available: false,
      error: 'Username is already taken',
    };
  }

  const takenInAccounts = existingAccountNames.some(
    (name) => name.trim().toLowerCase() === lower
  );
  if (takenInAccounts) {
    return {
      valid: true,
      available: false,
      error: 'Username is already taken',
    };
  }

  return { valid: true, available: true, error: null };
}

export function getTodayDateKey(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getSimulatedHeadToHead(
  username: string,
  targetName: string,
  targetElo: number,
  userElo: number
): { wins: number; losses: number; draws: number } {
  let seed = 0;
  const key = `${username.toLowerCase()}:${targetName.toLowerCase()}`;
  for (let i = 0; i < key.length; i += 1) {
    seed = (seed * 31 + key.charCodeAt(i)) % 997;
  }
  const total = 4 + (seed % 7);
  const diff = userElo - targetElo;
  const expectedShare = Math.min(0.85, Math.max(0.15, 0.5 + diff / 900));
  const wins = Math.round(total * expectedShare);
  const draws = seed % 2;
  const losses = Math.max(0, total - wins - draws);
  return { wins, losses, draws };
}

export interface GlobalSharedState {
  posts: CommunityPost[];
  clubs: Club[];
  tournaments: Tournament[];
  sidebarCollapsed: boolean;
}
