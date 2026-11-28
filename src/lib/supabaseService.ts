import { ALL_COUNTRIES, CountryOption } from '../data/countries';
import {
  DEFAULT_AVATAR,
  INITIAL_MODERATION_STATE,
  INITIAL_NOTIFICATIONS,
  INITIAL_PLAYER_PROFILE,
  PROFILE_BANNERS,
} from '../data/mockData';
import {
  AchievementId,
  ActiveGameSession,
  Club,
  ClubEmblemId,
  CommunityPost,
  NavTab,
  PlayerProfile,
  ThemeSettings,
} from '../types/game';
import { StoredAccountData } from '../utils/auth';
import { resolveCountryCode } from '../utils/countryFlags';
import { DEFAULT_THEME_SETTINGS, normalizeUiThemeId } from '../utils/themes';
import { ACHIEVEMENT_DEFINITIONS } from '../utils/wordleEngine';
import { supabase } from './supabase';

export interface SupabaseProfileRow {
  id: string;
  username: string;
  country?: string | null;
  elo?: number | null;
  puzzle_elo?: number | null;
  wins?: number | null;
  losses?: number | null;
  bio?: string | null;
  title?: string | null;
  username_color?: string | null;
  banner_gradient?: string | null;
  avatar_url?: string | null;
  club_id?: string | null;
  created_at?: string | null;
}

export interface SupabaseCommunityMessageRow {
  id: string;
  user_id?: string | null;
  author_id?: string | null;
  username?: string | null;
  author_name?: string | null;
  content?: string | null;
  message?: string | null;
  text?: string | null;
  caption?: string | null;
  likes?: number | null;
  club_id?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
}

export interface SupabaseClubRow {
  id: string;
  name?: string | null;
  tag?: string | null;
  description?: string | null;
  emblem_id?: string | null;
  emblem?: string | null;
  color_hex?: string | null;
  color?: string | null;
  created_by?: string | null;
  owner_id?: string | null;
  created_at?: string | null;
}

export interface SessionBoardSnapshot {
  userId: string;
  activeGame: ActiveGameSession | null;
  activeTab?: NavTab;
}

const SESSION_BOARD_KEY = 'werdull_active_board_session_v1';

const VALID_EMBLEMS = new Set<ClubEmblemId>([
  'crown',
  'shield',
  'sword',
  'flame',
  'owl',
  'bolt',
  'diamond',
  'compass',
]);

const VALID_ACHIEVEMENT_IDS = new Set<AchievementId>(
  ACHIEVEMENT_DEFINITIONS.map((d) => d.id)
);

export function bannerIdToGradientName(bannerId: string): string {
  const found = PROFILE_BANNERS.find((b) => b.id === bannerId);
  return found?.name || 'Slate';
}

export function gradientNameToBannerId(gradientName?: string | null): string {
  if (!gradientName) return PROFILE_BANNERS[0].id;
  const lower = gradientName.trim().toLowerCase();
  const byName = PROFILE_BANNERS.find((b) => b.name.toLowerCase() === lower);
  if (byName) return byName.id;
  const byId = PROFILE_BANNERS.find((b) => b.id.toLowerCase() === lower);
  return byId ? byId.id : PROFILE_BANNERS[0].id;
}

export function resolveCountryOption(raw?: string | null): CountryOption {
  if (!raw || !raw.trim()) {
    return ALL_COUNTRIES.find((c) => c.code === 'US') || ALL_COUNTRIES[0];
  }
  const trimmed = raw.trim();
  const upper = trimmed.toUpperCase();
  const byCode = ALL_COUNTRIES.find((c) => c.code === upper);
  if (byCode) return byCode;
  const lower = trimmed.toLowerCase();
  const byName = ALL_COUNTRIES.find((c) => c.name.toLowerCase() === lower);
  if (byName) return byName;
  const code = resolveCountryCode(trimmed, trimmed, trimmed);
  return (
    ALL_COUNTRIES.find((c) => c.code === code) ||
    ALL_COUNTRIES.find((c) => c.code === 'US') ||
    ALL_COUNTRIES[0]
  );
}

export function parseAchievementTitle(
  rawTitle?: string | null
): AchievementId | null {
  if (!rawTitle || !rawTitle.trim()) return null;
  const upper = rawTitle.trim().toUpperCase() as AchievementId;
  if (VALID_ACHIEVEMENT_IDS.has(upper)) return upper;
  const byTag = ACHIEVEMENT_DEFINITIONS.find(
    (d) => d.tag.toUpperCase() === upper
  );
  return byTag ? byTag.id : null;
}

export function formatRelativeTimestamp(iso?: string | null): string {
  if (!iso) return 'Just now';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

export function mapSupabaseRowToStoredAccount(
  row: SupabaseProfileRow,
  options?: {
    isCurrentUser?: boolean;
    metadata?: Record<string, unknown>;
    existing?: StoredAccountData | null;
  }
): StoredAccountData {
  const meta = options?.metadata || {};
  const existingProfile = options?.existing?.profile;
  const countryOpt = resolveCountryOption(
    row.country || (typeof meta.country === 'string' ? meta.country : null)
  );
  const wins = Math.max(0, Number(row.wins ?? 0));
  const losses = Math.max(0, Number(row.losses ?? 0));
  const gamesPlayed = wins + losses;
  const elo = Number(row.elo ?? 1200);
  const puzzleElo = Number(row.puzzle_elo ?? 1200);
  const bannerId = gradientNameToBannerId(row.banner_gradient);
  const equippedTag = parseAchievementTitle(row.title);

  const metaPlacement =
    typeof meta.placementMatchesPlayed === 'number'
      ? meta.placementMatchesPlayed
      : undefined;
  const placementMatchesPlayed = options?.isCurrentUser
    ? Math.max(
        existingProfile?.placementMatchesPlayed ?? 0,
        metaPlacement ?? Math.min(3, gamesPlayed)
      )
    : 3;

  const clubId =
    row.club_id !== undefined
      ? row.club_id
      : typeof meta.clubId === 'string' || meta.clubId === null
      ? (meta.clubId as string | null)
      : existingProfile?.clubId ?? null;

  const unlockedFromMeta = Array.isArray(meta.unlockedAchievements)
    ? (meta.unlockedAchievements.filter((id) =>
        VALID_ACHIEVEMENT_IDS.has(id as AchievementId)
      ) as AchievementId[])
    : [];

  const unlockedAchievements = Array.from(
    new Set<AchievementId>([
      ...(existingProfile?.unlockedAchievements || []),
      ...unlockedFromMeta,
      ...(equippedTag ? [equippedTag] : []),
    ])
  );

  const pinnedFromMeta = Array.isArray(meta.pinnedAchievements)
    ? (meta.pinnedAchievements.filter((id) =>
        VALID_ACHIEVEMENT_IDS.has(id as AchievementId)
      ) as AchievementId[])
    : existingProfile?.pinnedAchievements || [];

  const theme: ThemeSettings = options?.existing?.theme || {
    ...DEFAULT_THEME_SETTINGS,
    ...(typeof meta.theme === 'object' && meta.theme
      ? (meta.theme as Partial<ThemeSettings>)
      : {}),
    uiTheme: normalizeUiThemeId(
      typeof meta.theme === 'object' && meta.theme
        ? (meta.theme as Partial<ThemeSettings>).uiTheme
        : undefined
    ),
  };

  const profile: PlayerProfile = {
    ...INITIAL_PLAYER_PROFILE,
    ...(existingProfile || {}),
    username: row.username || existingProfile?.username || 'Player',
    usernameColor: row.username_color || '#ffffff',
    avatar: row.avatar_url ? row.avatar_url : DEFAULT_AVATAR,
    bannerId,
    countryCode: countryOpt.code,
    countryFlag: countryOpt.flag,
    countryName: countryOpt.name,
    clubId: clubId ?? null,
    elo,
    peakElo: Math.max(existingProfile?.peakElo ?? elo, elo),
    puzzleRating: puzzleElo,
    gamesPlayed: Math.max(existingProfile?.gamesPlayed ?? 0, gamesPlayed),
    gamesWon: Math.max(existingProfile?.gamesWon ?? 0, wins),
    bio: typeof row.bio === 'string' ? row.bio : '',
    equippedTag,
    unlockedAchievements,
    pinnedAchievements: pinnedFromMeta.slice(0, 3),
    placementMatchesPlayed,
    soundEnabled:
      typeof meta.soundEnabled === 'boolean'
        ? meta.soundEnabled
        : existingProfile?.soundEnabled ?? true,
    hardModeDefault:
      typeof meta.hardModeDefault === 'boolean'
        ? meta.hardModeDefault
        : existingProfile?.hardModeDefault ?? false,
    swapEnterBackspace:
      typeof meta.swapEnterBackspace === 'boolean'
        ? meta.swapEnterBackspace
        : existingProfile?.swapEnterBackspace ?? false,
    preferredWordLength:
      meta.preferredWordLength === 5 ||
      meta.preferredWordLength === 6 ||
      meta.preferredWordLength === 7 ||
      meta.preferredWordLength === 'random' ||
      meta.preferredWordLength === 'dynamic'
        ? meta.preferredWordLength
        : existingProfile?.preferredWordLength ?? 'random',
  };

  return {
    id: row.id,
    username: profile.username,
    passwordHash: '',
    createdAt: row.created_at || new Date().toISOString(),
    profile,
    moderation: options?.existing?.moderation || { ...INITIAL_MODERATION_STATE },
    matches: options?.existing?.matches || [],
    notifications:
      options?.existing?.notifications ||
      INITIAL_NOTIFICATIONS.map((n) => ({ ...n })),
    theme,
    activeGame: options?.existing?.activeGame ?? null,
  };
}

export function mapCommunityRowToPost(
  row: SupabaseCommunityMessageRow,
  profilesById: Map<string, StoredAccountData>,
  clubTagByClubId: Map<string, string>
): CommunityPost {
  const authorId = row.user_id || row.author_id || '';
  const authorAccount = authorId ? profilesById.get(authorId) : undefined;
  const authorProfile = authorAccount?.profile;
  const meta = (row.metadata && typeof row.metadata === 'object'
    ? row.metadata
    : {}) as Record<string, unknown>;

  const authorName =
    row.username ||
    row.author_name ||
    authorProfile?.username ||
    (typeof meta.authorName === 'string' ? meta.authorName : 'Player');

  const clubTag =
    (authorProfile?.clubId && clubTagByClubId.get(authorProfile.clubId)) ||
    (typeof meta.authorClubTag === 'string' ? meta.authorClubTag : null);

  return {
    id: String(row.id),
    authorName,
    authorAvatar: authorProfile?.avatar || DEFAULT_AVATAR,
    authorCountryCode: authorProfile?.countryCode || 'US',
    authorFlag: authorProfile?.countryFlag || '🇺🇸',
    authorElo: authorProfile?.elo ?? 1200,
    authorUnrated: authorProfile
      ? authorProfile.placementMatchesPlayed < 3
      : false,
    authorTag: authorProfile?.equippedTag ?? null,
    authorClubTag: clubTag,
    authorUsernameColor: authorProfile?.usernameColor || '#ffffff',
    caption:
      row.content ??
      row.message ??
      row.text ??
      row.caption ??
      '',
    createdAt: formatRelativeTimestamp(row.created_at),
    likes: Math.max(0, Number(row.likes ?? 0)),
    likedByUser: false,
    attachedMatch:
      (meta.attachedMatch as CommunityPost['attachedMatch']) || undefined,
    mediaUrl:
      typeof meta.mediaUrl === 'string' ? meta.mediaUrl : undefined,
    mediaType:
      meta.mediaType === 'image' || meta.mediaType === 'video'
        ? meta.mediaType
        : undefined,
    comments: Array.isArray(meta.comments)
      ? (meta.comments as CommunityPost['comments'])
      : [],
  };
}

export function mapClubRowToClub(row: SupabaseClubRow): Club {
  const rawEmblem = (row.emblem_id || row.emblem || 'crown') as ClubEmblemId;
  const emblemId: ClubEmblemId = VALID_EMBLEMS.has(rawEmblem)
    ? rawEmblem
    : 'crown';
  return {
    id: String(row.id),
    name: row.name || 'Werdull Club',
    tag: (row.tag || 'CLB').toUpperCase().slice(0, 4),
    emblemId,
    colorHex: row.color_hex || row.color || '#81B64C',
    description:
      row.description ||
      'Competitive Werdull club training Ranked deduction and endgame strategy.',
    seedMemberCount: 0,
    seedCombinedElo: 0,
    isUserCreated: true,
    announcements: [],
    chatMessages: [],
  };
}

// --- SessionStorage Active Board Persistence ---

export function saveSessionBoard(
  userId: string,
  activeGame: ActiveGameSession | null,
  activeTab?: NavTab
): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const payload: SessionBoardSnapshot = {
      userId,
      activeGame,
      activeTab,
    };
    window.sessionStorage.setItem(SESSION_BOARD_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export function loadSessionBoard(userId: string): {
  activeGame: ActiveGameSession | null;
  activeTab?: NavTab;
} {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return { activeGame: null };
  }
  try {
    const raw = window.sessionStorage.getItem(SESSION_BOARD_KEY);
    if (!raw) return { activeGame: null };
    const parsed = JSON.parse(raw) as Partial<SessionBoardSnapshot>;
    if (parsed.userId !== userId) {
      return { activeGame: null };
    }
    return {
      activeGame: parsed.activeGame ?? null,
      activeTab: parsed.activeTab,
    };
  } catch {
    return { activeGame: null };
  }
}

export function clearSessionBoard(): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(SESSION_BOARD_KEY);
  } catch {
    // Ignore storage errors
  }
}

// --- Supabase Database Operations ---

export async function insertInitialProfile(params: {
  id: string;
  username: string;
  country: string;
}): Promise<{ data: SupabaseProfileRow | null; error: string | null }> {
  const row = {
    id: params.id,
    username: params.username.trim(),
    country: params.country,
    elo: 1200,
    puzzle_elo: 1200,
    wins: 0,
    losses: 0,
    bio: '',
    title: '',
    username_color: '#ffffff',
    banner_gradient: 'Slate',
    avatar_url: '',
  };

  const { data, error } = await supabase
    .from('profiles')
    .insert(row)
    .select('*')
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }
  return { data: (data as SupabaseProfileRow) || row, error: null };
}

export async function fetchProfileById(
  userId: string
): Promise<{ data: SupabaseProfileRow | null; error: string | null }> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }
  return { data: (data as SupabaseProfileRow | null) ?? null, error: null };
}

export async function fetchLeaderboardProfiles(): Promise<{
  data: SupabaseProfileRow[];
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .order('elo', { ascending: false });

  if (error) {
    return { data: [], error: error.message };
  }
  return { data: (data as SupabaseProfileRow[]) || [], error: null };
}

export async function isUsernameTakenInProfiles(
  username: string,
  excludeUserId?: string
): Promise<boolean> {
  const clean = username.trim();
  if (!clean) return false;
  let query = supabase
    .from('profiles')
    .select('id, username')
    .ilike('username', clean)
    .limit(1);
  if (excludeUserId) {
    query = query.neq('id', excludeUserId);
  }
  const { data, error } = await query;
  if (error || !data) return false;
  return data.length > 0;
}

export async function syncProfileToSupabase(
  userId: string,
  profile: PlayerProfile
): Promise<{ ok: boolean; error?: string }> {
  const payload = {
    id: userId,
    username: profile.username,
    country: profile.countryCode,
    elo: profile.elo,
    puzzle_elo: profile.puzzleRating,
    wins: profile.gamesWon,
    losses: Math.max(0, profile.gamesPlayed - profile.gamesWon),
    bio: profile.bio ?? '',
    title: profile.equippedTag ?? '',
    username_color: profile.usernameColor || '#ffffff',
    banner_gradient: bannerIdToGradientName(profile.bannerId),
    avatar_url: profile.avatar === DEFAULT_AVATAR ? '' : profile.avatar,
  };

  const { error: updateErr } = await supabase
    .from('profiles')
    .update({
      username: payload.username,
      country: payload.country,
      elo: payload.elo,
      puzzle_elo: payload.puzzle_elo,
      wins: payload.wins,
      losses: payload.losses,
      bio: payload.bio,
      title: payload.title,
      username_color: payload.username_color,
      banner_gradient: payload.banner_gradient,
      avatar_url: payload.avatar_url,
    })
    .eq('id', userId);

  if (!updateErr) {
    return { ok: true };
  }

  const { error: upsertErr } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' });

  if (upsertErr) {
    return { ok: false, error: upsertErr.message };
  }
  return { ok: true };
}

export async function fetchCommunityMessagesRaw(): Promise<{
  data: SupabaseCommunityMessageRow[];
  error: string | null;
}> {
  const first = await supabase
    .from('community_messages')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (!first.error) {
    return {
      data: (first.data as SupabaseCommunityMessageRow[]) || [],
      error: null,
    };
  }

  if (
    first.error.message.toLowerCase().includes('created_at') ||
    first.error.code === '42703' ||
    first.error.code === 'PGRST204'
  ) {
    const fallback = await supabase
      .from('community_messages')
      .select('*')
      .limit(100);
    if (!fallback.error) {
      return {
        data: (fallback.data as SupabaseCommunityMessageRow[]) || [],
        error: null,
      };
    }
    return { data: [], error: fallback.error.message };
  }

  return { data: [], error: first.error.message };
}

export async function postCommunityMessageToSupabase(params: {
  userId: string;
  username: string;
  content: string;
  metadata?: Record<string, unknown>;
}): Promise<{ data: SupabaseCommunityMessageRow | null; error: string | null }> {
  const candidates: Record<string, unknown>[] = [
    {
      user_id: params.userId,
      username: params.username,
      content: params.content,
      ...(params.metadata ? { metadata: params.metadata } : {}),
    },
    {
      user_id: params.userId,
      username: params.username,
      content: params.content,
    },
    {
      user_id: params.userId,
      content: params.content,
    },
    {
      user_id: params.userId,
      username: params.username,
      message: params.content,
    },
    {
      user_id: params.userId,
      message: params.content,
    },
    {
      user_id: params.userId,
      text: params.content,
    },
  ];

  let lastError: string | null = null;
  for (const payload of candidates) {
    const { data, error } = await supabase
      .from('community_messages')
      .insert(payload)
      .select('*')
      .maybeSingle();
    if (!error) {
      return {
        data: (data as SupabaseCommunityMessageRow) || null,
        error: null,
      };
    }
    lastError = error.message;
    // Stop retrying immediately on permission/RLS errors instead of hammering variants
    if (error.code === '42501') {
      break;
    }
  }

  return { data: null, error: lastError };
}

export async function updateCommunityMessageLikesInSupabase(
  postId: string,
  likes: number
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from('community_messages')
    .update({ likes })
    .eq('id', postId);
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function fetchClubsRaw(): Promise<{
  data: SupabaseClubRow[];
  error: string | null;
}> {
  const first = await supabase
    .from('clubs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (!first.error) {
    return { data: (first.data as SupabaseClubRow[]) || [], error: null };
  }

  if (
    first.error.message.toLowerCase().includes('created_at') ||
    first.error.code === '42703' ||
    first.error.code === 'PGRST204'
  ) {
    const fallback = await supabase.from('clubs').select('*').limit(100);
    if (!fallback.error) {
      return { data: (fallback.data as SupabaseClubRow[]) || [], error: null };
    }
    return { data: [], error: fallback.error.message };
  }

  return { data: [], error: first.error.message };
}

export async function createClubInSupabase(params: {
  userId: string;
  name: string;
  tag: string;
  emblemId: ClubEmblemId;
  colorHex: string;
  description: string;
}): Promise<{ data: SupabaseClubRow | null; error: string | null }> {
  const candidates: Record<string, unknown>[] = [
    {
      name: params.name,
      tag: params.tag,
      emblem_id: params.emblemId,
      color_hex: params.colorHex,
      description: params.description,
      created_by: params.userId,
    },
    {
      name: params.name,
      tag: params.tag,
      emblem: params.emblemId,
      color: params.colorHex,
      description: params.description,
      owner_id: params.userId,
    },
    {
      name: params.name,
      tag: params.tag,
      description: params.description,
    },
    {
      name: params.name,
      description: params.description,
    },
  ];

  let lastError: string | null = null;
  for (const payload of candidates) {
    const { data, error } = await supabase
      .from('clubs')
      .insert(payload)
      .select('*')
      .maybeSingle();
    if (!error) {
      return { data: (data as SupabaseClubRow) || null, error: null };
    }
    lastError = error.message;
    if (error.code === '42501') {
      break;
    }
  }

  return { data: null, error: lastError };
}
