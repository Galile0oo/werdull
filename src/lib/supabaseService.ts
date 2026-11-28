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
  ChatMessage,
  ChatRoom,
  Club,
  ClubEmblemId,
  CommunityPost,
  CustomChallengeRecord,
  NavTab,
  PlayerProfile,
  ThemeSettings,
  WordLength,
} from '../types/game';
import { normalizeUsername, StoredAccountData } from '../utils/auth';
import { resolveCountryCode } from '../utils/countryFlags';
import { DEFAULT_THEME_SETTINGS, normalizeUiThemeId } from '../utils/themes';
import { normalizeUsernameFontId } from '../utils/usernameFonts';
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
  username_font?: string | null;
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

  const usernameFont = normalizeUsernameFontId(
    row.username_font ??
      (typeof meta.usernameFont === 'string' ? meta.usernameFont : null) ??
      existingProfile?.usernameFont
  );

  const profile: PlayerProfile = {
    ...INITIAL_PLAYER_PROFILE,
    ...(existingProfile || {}),
    username: row.username || existingProfile?.username || 'Player',
    usernameColor: row.username_color || '#ffffff',
    usernameFont,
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
    authorUsernameFont: normalizeUsernameFontId(
      authorProfile?.usernameFont ||
        (typeof meta.authorUsernameFont === 'string'
          ? meta.authorUsernameFont
          : null)
    ),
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

function isMissingFontColumnError(err: {
  code?: string;
  message?: string;
} | null): boolean {
  if (!err) return false;
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    Boolean(err.message?.toLowerCase().includes('username_font'))
  );
}

export async function insertInitialProfile(params: {
  id: string;
  username: string;
  country: string;
}): Promise<{ data: SupabaseProfileRow | null; error: string | null }> {
  const cleanUsername = normalizeUsername(params.username);
  const baseRow = {
    id: params.id,
    username: cleanUsername,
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

  const rowWithFont = {
    ...baseRow,
    username_font: 'default',
  };

  const { data, error } = await supabase
    .from('profiles')
    .insert(rowWithFont)
    .select('*')
    .maybeSingle();

  if (!error) {
    return { data: (data as SupabaseProfileRow) || rowWithFont, error: null };
  }

  if (isMissingFontColumnError(error)) {
    const retry = await supabase
      .from('profiles')
      .insert(baseRow)
      .select('*')
      .maybeSingle();
    if (!retry.error) {
      return {
        data: (retry.data as SupabaseProfileRow) || baseRow,
        error: null,
      };
    }
    return { data: null, error: retry.error.message };
  }

  return { data: null, error: error.message };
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
  const clean = normalizeUsername(username);
  if (!clean) return false;
  let query = supabase
    .from('profiles')
    .select('id, username')
    .ilike('username', clean)
    .limit(10);
  if (excludeUserId) {
    query = query.neq('id', excludeUserId);
  }
  const { data, error } = await query;
  if (error || !data) return false;
  const cleanLower = clean.toLowerCase();
  return data.some(
    (row) =>
      typeof row.username === 'string' &&
      normalizeUsername(row.username).toLowerCase() === cleanLower
  );
}

export async function syncProfileToSupabase(
  userId: string,
  profile: PlayerProfile
): Promise<{ ok: boolean; error?: string }> {
  const baseFields = {
    username: normalizeUsername(profile.username),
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

  const fieldsWithFont = {
    ...baseFields,
    username_font: normalizeUsernameFontId(profile.usernameFont),
  };

  const { error: updateErr } = await supabase
    .from('profiles')
    .update(fieldsWithFont)
    .eq('id', userId);

  if (!updateErr) {
    return { ok: true };
  }

  if (isMissingFontColumnError(updateErr)) {
    const retryUpdate = await supabase
      .from('profiles')
      .update(baseFields)
      .eq('id', userId);
    if (!retryUpdate.error) {
      return { ok: true };
    }
  }

  const { error: upsertErr } = await supabase
    .from('profiles')
    .upsert({ id: userId, ...fieldsWithFont }, { onConflict: 'id' });

  if (!upsertErr) {
    return { ok: true };
  }

  if (isMissingFontColumnError(upsertErr)) {
    const retryUpsert = await supabase
      .from('profiles')
      .upsert({ id: userId, ...baseFields }, { onConflict: 'id' });
    if (!retryUpsert.error) {
      return { ok: true };
    }
    return { ok: false, error: retryUpsert.error.message };
  }

  return { ok: false, error: upsertErr.message };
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

// --- Friendships (`public.friendships`) ---

export interface SupabaseFriendshipRow {
  id: string;
  user_id: string;
  friend_id: string;
  status?: string | null;
  created_at?: string | null;
}

export async function fetchFriendshipsForUser(userId: string): Promise<{
  data: SupabaseFriendshipRow[];
  error: string | null;
}> {
  const first = await supabase
    .from('friendships')
    .select('*')
    .or(`user_id.eq.${userId},friend_id.eq.${userId}`)
    .order('created_at', { ascending: false })
    .limit(200);

  if (!first.error) {
    return {
      data: (first.data as SupabaseFriendshipRow[]) || [],
      error: null,
    };
  }

  if (
    first.error.message.toLowerCase().includes('created_at') ||
    first.error.code === '42703' ||
    first.error.code === 'PGRST204'
  ) {
    const fallback = await supabase
      .from('friendships')
      .select('*')
      .or(`user_id.eq.${userId},friend_id.eq.${userId}`)
      .limit(200);
    if (!fallback.error) {
      return {
        data: (fallback.data as SupabaseFriendshipRow[]) || [],
        error: null,
      };
    }
    return { data: [], error: fallback.error.message };
  }

  return { data: [], error: first.error.message };
}

export async function addFriendshipInSupabase(params: {
  userId: string;
  friendId: string;
}): Promise<{ data: SupabaseFriendshipRow | null; error: string | null }> {
  const { userId, friendId } = params;
  if (!userId || !friendId || userId === friendId) {
    return { data: null, error: 'Cannot add yourself as a friend.' };
  }

  const existingRes = await supabase
    .from('friendships')
    .select('*')
    .or(
      `and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`
    )
    .limit(1);

  if (!existingRes.error && existingRes.data && existingRes.data.length > 0) {
    return {
      data: existingRes.data[0] as SupabaseFriendshipRow,
      error: null,
    };
  }

  const { data, error } = await supabase
    .from('friendships')
    .insert({
      user_id: userId,
      friend_id: friendId,
      status: 'accepted',
    })
    .select('*')
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }

  return {
    data: (data as SupabaseFriendshipRow) || {
      id: `fr_${Date.now()}`,
      user_id: userId,
      friend_id: friendId,
      status: 'accepted',
      created_at: new Date().toISOString(),
    },
    error: null,
  };
}

export async function removeFriendshipInSupabase(params: {
  userId: string;
  friendId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { userId, friendId } = params;
  const { error } = await supabase
    .from('friendships')
    .delete()
    .or(
      `and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`
    );

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

// --- Direct & Group Chat (`public.chat_rooms` & `public.chat_messages`) ---

export interface SupabaseChatRoomRow {
  id: string;
  name?: string | null;
  is_group?: boolean | null;
  member_ids?: unknown;
  created_by?: string | null;
  created_at?: string | null;
}

export interface SupabaseChatMessageRow {
  id: string;
  room_id: string;
  sender_id: string;
  sender_username?: string | null;
  content?: string | null;
  created_at?: string | null;
}

export function mapChatRoomRow(row: SupabaseChatRoomRow): ChatRoom {
  const rawMembers = Array.isArray(row.member_ids)
    ? row.member_ids.map((m) => String(m)).filter(Boolean)
    : [];
  return {
    id: String(row.id),
    name: typeof row.name === 'string' ? row.name : '',
    isGroup: Boolean(row.is_group),
    memberIds: Array.from(new Set(rawMembers)),
    createdBy: row.created_by ? String(row.created_by) : '',
    createdAt: row.created_at || new Date().toISOString(),
  };
}

export function mapChatMessageRow(row: SupabaseChatMessageRow): ChatMessage {
  return {
    id: String(row.id),
    roomId: String(row.room_id),
    senderId: String(row.sender_id),
    senderUsername: row.sender_username || 'Player',
    content: row.content || '',
    createdAt: formatRelativeTimestamp(row.created_at),
  };
}

export async function fetchChatRoomsForUser(userId: string): Promise<{
  data: ChatRoom[];
  error: string | null;
}> {
  // Query directly without strict FK joins so rooms never fail to load
  const first = await supabase
    .from('chat_rooms')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (!first.error) {
    const rooms = ((first.data as SupabaseChatRoomRow[]) || [])
      .map(mapChatRoomRow)
      .filter((room) => room.memberIds.includes(userId));
    return { data: rooms, error: null };
  }

  if (
    first.error.message.toLowerCase().includes('created_at') ||
    first.error.code === '42703' ||
    first.error.code === 'PGRST204'
  ) {
    const fallback = await supabase.from('chat_rooms').select('*').limit(200);
    if (!fallback.error) {
      const rooms = ((fallback.data as SupabaseChatRoomRow[]) || [])
        .map(mapChatRoomRow)
        .filter((room) => room.memberIds.includes(userId));
      return { data: rooms, error: null };
    }
    return { data: [], error: fallback.error.message };
  }

  return { data: [], error: first.error.message };
}

export async function createChatRoomInSupabase(params: {
  name: string;
  isGroup: boolean;
  memberIds: string[];
  createdBy: string;
}): Promise<{ data: ChatRoom | null; error: string | null }> {
  const uniqueMembers = Array.from(
    new Set([params.createdBy, ...params.memberIds].filter(Boolean))
  );
  const { data, error } = await supabase
    .from('chat_rooms')
    .insert({
      name: params.name.trim(),
      is_group: params.isGroup,
      member_ids: uniqueMembers,
      created_by: params.createdBy,
    })
    .select('*')
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }

  if (data) {
    return { data: mapChatRoomRow(data as SupabaseChatRoomRow), error: null };
  }

  return {
    data: {
      id: `room_${Date.now()}`,
      name: params.name.trim(),
      isGroup: params.isGroup,
      memberIds: uniqueMembers,
      createdBy: params.createdBy,
      createdAt: new Date().toISOString(),
    },
    error: null,
  };
}

export async function fetchChatMessagesForRoom(roomId: string): Promise<{
  data: ChatMessage[];
  error: string | null;
}> {
  // Query directly without strict FK joins so messages never fail to load
  const first = await supabase
    .from('chat_messages')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: true })
    .limit(200);

  if (!first.error) {
    return {
      data: ((first.data as SupabaseChatMessageRow[]) || []).map(
        mapChatMessageRow
      ),
      error: null,
    };
  }

  if (
    first.error.message.toLowerCase().includes('created_at') ||
    first.error.code === '42703' ||
    first.error.code === 'PGRST204'
  ) {
    const fallback = await supabase
      .from('chat_messages')
      .select('*')
      .eq('room_id', roomId)
      .limit(200);
    if (!fallback.error) {
      return {
        data: ((fallback.data as SupabaseChatMessageRow[]) || []).map(
          mapChatMessageRow
        ),
        error: null,
      };
    }
    return { data: [], error: fallback.error.message };
  }

  return { data: [], error: first.error.message };
}

export async function sendChatMessageInSupabase(params: {
  roomId: string;
  senderId: string;
  senderUsername: string;
  content: string;
}): Promise<{ data: ChatMessage | null; error: string | null }> {
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({
      room_id: params.roomId,
      sender_id: params.senderId,
      sender_username: params.senderUsername,
      content: params.content,
    })
    .select('*')
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }

  if (data) {
    return {
      data: mapChatMessageRow(data as SupabaseChatMessageRow),
      error: null,
    };
  }

  return {
    data: {
      id: `msg_${Date.now()}`,
      roomId: params.roomId,
      senderId: params.senderId,
      senderUsername: params.senderUsername,
      content: params.content,
      createdAt: 'Just now',
    },
    error: null,
  };
}

// --- Custom Friend Challenges (`public.custom_challenges`) ---

export interface SupabaseCustomChallengeRow {
  id: string;
  code: string;
  creator_id?: string | null;
  creator_username?: string | null;
  mode?: string | null;
  word_length?: number | null;
  words?: unknown;
  created_at?: string | null;
}

export function mapCustomChallengeRow(
  row: SupabaseCustomChallengeRow
): CustomChallengeRecord {
  const len: WordLength =
    row.word_length === 6 || row.word_length === 7 ? row.word_length : 5;
  const words = Array.isArray(row.words)
    ? row.words
        .map((w) => String(w).trim().toUpperCase())
        .filter((w) => /^[A-Z]+$/.test(w) && w.length === len)
    : [];
  return {
    id: String(row.id),
    code: String(row.code).trim().toUpperCase(),
    creatorId: row.creator_id ? String(row.creator_id) : '',
    creatorUsername: row.creator_username || 'Player',
    mode: row.mode === 'custom' ? 'custom' : 'standard',
    wordLength: len,
    words,
    createdAt: row.created_at || undefined,
  };
}

export async function createCustomChallengeInSupabase(params: {
  code: string;
  creatorId: string;
  creatorUsername: string;
  mode: 'standard' | 'custom';
  wordLength: WordLength;
  words: string[];
}): Promise<{ data: CustomChallengeRecord | null; error: string | null }> {
  const normalizedCode = params.code.trim().toUpperCase();
  const normalizedWords = params.words.map((w) => w.trim().toUpperCase());

  const { data, error } = await supabase
    .from('custom_challenges')
    .insert({
      code: normalizedCode,
      creator_id: params.creatorId,
      creator_username: params.creatorUsername,
      mode: params.mode,
      word_length: params.wordLength,
      words: normalizedWords,
    })
    .select('*')
    .maybeSingle();

  if (error) {
    return { data: null, error: error.message };
  }

  if (data) {
    return {
      data: mapCustomChallengeRow(data as SupabaseCustomChallengeRow),
      error: null,
    };
  }

  return {
    data: {
      id: `ch_${Date.now()}`,
      code: normalizedCode,
      creatorId: params.creatorId,
      creatorUsername: params.creatorUsername,
      mode: params.mode,
      wordLength: params.wordLength,
      words: normalizedWords,
      createdAt: new Date().toISOString(),
    },
    error: null,
  };
}

export async function fetchCustomChallengeByCode(code: string): Promise<{
  data: CustomChallengeRecord | null;
  error: string | null;
}> {
  const normalizedCode = code.trim().toUpperCase();
  if (!normalizedCode) {
    return { data: null, error: null };
  }

  const first = await supabase
    .from('custom_challenges')
    .select('*')
    .eq('code', normalizedCode)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!first.error) {
    return {
      data: first.data
        ? mapCustomChallengeRow(first.data as SupabaseCustomChallengeRow)
        : null,
      error: null,
    };
  }

  if (
    first.error.message.toLowerCase().includes('created_at') ||
    first.error.code === '42703' ||
    first.error.code === 'PGRST204'
  ) {
    const fallback = await supabase
      .from('custom_challenges')
      .select('*')
      .eq('code', normalizedCode)
      .limit(1)
      .maybeSingle();
    if (!fallback.error) {
      return {
        data: fallback.data
          ? mapCustomChallengeRow(fallback.data as SupabaseCustomChallengeRow)
          : null,
        error: null,
      };
    }
    return { data: null, error: fallback.error.message };
  }

  return { data: null, error: first.error.message };
}
