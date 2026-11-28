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
  normalized: string;
}

const USERNAME_CHARS_REGEX = /^[A-Za-z0-9 _\-!?.]+$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/ +/g, ' ');
}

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
  normalized: string;
} {
  const normalized = normalizeUsername(raw);
  if (!normalized) {
    return {
      valid: false,
      error: 'Username is required (3–18 characters).',
      normalized,
    };
  }
  if (!USERNAME_CHARS_REGEX.test(normalized)) {
    return {
      valid: false,
      error:
        'Only letters, numbers, single spaces, underscores (_), hyphens (-), exclamation marks (!), question marks (?), and periods (.) are allowed.',
      normalized,
    };
  }
  if (normalized.length < 3) {
    return {
      valid: false,
      error: 'Username must be at least 3 characters.',
      normalized,
    };
  }
  if (normalized.length > 18) {
    return {
      valid: false,
      error: 'Username cannot exceed 18 characters.',
      normalized,
    };
  }
  return { valid: true, error: null, normalized };
}

export function getReservedUsernames(): Set<string> {
  const reserved = new Set<string>();

  for (const bot of WORD_BOTS) {
    reserved.add(normalizeUsername(bot.name).toLowerCase());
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
  const formatCheck = validateUsernameFormat(rawUsername);
  if (!formatCheck.valid) {
    return {
      valid: false,
      available: false,
      error: formatCheck.error,
      normalized: formatCheck.normalized,
    };
  }

  const lower = formatCheck.normalized.toLowerCase();
  const currentLower = currentUsername
    ? normalizeUsername(currentUsername).toLowerCase()
    : '';
  if (currentLower && lower === currentLower) {
    return {
      valid: true,
      available: true,
      error: null,
      normalized: formatCheck.normalized,
    };
  }

  const reserved = getReservedUsernames();
  if (reserved.has(lower)) {
    return {
      valid: true,
      available: false,
      error: 'Username is already taken',
      normalized: formatCheck.normalized,
    };
  }

  const takenInAccounts = existingAccountNames.some(
    (name) => normalizeUsername(name).toLowerCase() === lower
  );
  if (takenInAccounts) {
    return {
      valid: true,
      available: false,
      error: 'Username is already taken',
      normalized: formatCheck.normalized,
    };
  }

  return {
    valid: true,
    available: true,
    error: null,
    normalized: formatCheck.normalized,
  };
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
