import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { AuthPortal } from './components/AuthPortal';
import { ClubsView } from './components/ClubsView';
import { CommunityHub } from './components/CommunityHub';
import { CountryFlag } from './components/CountryFlag';
import { GameAnalysisModal } from './components/GameAnalysisModal';
import { HomeDashboard } from './components/HomeDashboard';
import { LeaderboardView } from './components/LeaderboardView';
import { LearnCoach } from './components/LearnCoach';
import { NotificationsModal } from './components/NotificationsModal';
import {
  BlitzSummary,
  BlitzWordResult,
  PlayArena,
  PlayLaunchIntent,
} from './components/PlayArena';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { ClubTagBadge } from './components/PlayerTag';
import { ProfileView } from './components/ProfileView';
import { PuzzlesView } from './components/PuzzlesView';
import { Sidebar } from './components/Sidebar';
import { SocialHub } from './components/SocialHub';
import { ThemeCustomizer } from './components/ThemeCustomizer';
import { TournamentsView } from './components/TournamentsView';
import { WerdullLogo } from './components/WerdullLogo';
import { CountryOption } from './data/countries';
import {
  DEFAULT_AVATAR,
  INITIAL_MODERATION_STATE,
  INITIAL_NOTIFICATIONS,
  INITIAL_PLAYER_PROFILE,
} from './data/mockData';
import { getAnswerPoolByLength } from './data/words';
import { supabase, toWerdullAuthEmail } from './lib/supabase';
import {
  addFriendshipInSupabase,
  clearSessionBoard,
  createChatRoomInSupabase,
  createClubInSupabase,
  createCustomChallengeInSupabase,
  fetchChatMessagesForRoom,
  fetchChatRoomsForUser,
  fetchClubsRaw,
  fetchCommunityMessagesRaw,
  fetchCustomChallengeByCode,
  fetchFriendshipsForUser,
  fetchLeaderboardProfiles,
  fetchProfileById,
  insertInitialProfile,
  isUsernameTakenInProfiles,
  loadSessionBoard,
  mapClubRowToClub,
  mapCommunityRowToPost,
  mapSupabaseRowToStoredAccount,
  postCommunityMessageToSupabase,
  removeFriendshipInSupabase,
  saveSessionBoard,
  sendChatMessageInSupabase,
  syncProfileToSupabase,
  updateCommunityMessageLikesInSupabase,
} from './lib/supabaseService';
import {
  AchievementId,
  ActiveGameSession,
  ChatMessage,
  ChatRoom,
  Club,
  ClubAnnouncement,
  ClubChatMessage,
  ClubEmblemId,
  CommunityPost,
  FriendRecord,
  GameMode,
  LengthPreference,
  MatchRecord,
  NavTab,
  NotificationCategory,
  NotificationItem,
  PlayerModalTarget,
  PlayerProfile,
  PlaySubMode,
  TacticalPuzzle,
  ThemeSettings,
  TileStatus,
  Tournament,
  TournamentFormat,
  UsernameFontId,
  WordEntry,
  WordLength,
} from './types/game';
import {
  checkUsernameAvailability,
  normalizeUsername,
  StoredAccountData,
} from './utils/auth';
import { findDirectMessageRoom } from './utils/social';
import { normalizeUsernameFontId } from './utils/usernameFonts';
import { resolveCountryCode } from './utils/countryFlags';
import {
  applyModerationPenalty,
  isUserBanned,
  scanContentForViolations,
} from './utils/moderation';
import { decodeSecretWord } from './utils/obfuscation';
import { consumeBackupCode, verifyTotpCode } from './utils/security';
import { detectForcedMate } from './utils/stockfishEngine';
import {
  DEFAULT_THEME_SETTINGS,
  getContrastTextHex,
  normalizeUiThemeId,
  UI_THEMES,
} from './utils/themes';
import {
  createCustomTournament,
  joinTournamentForUser,
  recordTournamentMatchResult,
} from './utils/tournaments';
import {
  ACHIEVEMENT_DEFINITIONS,
  calculateEloDelta,
  evaluateAchievements,
} from './utils/wordleEngine';

function makeNotification(
  category: NotificationCategory,
  title: string,
  message: string
): NotificationItem {
  return {
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    category,
    title,
    message,
    createdAt: 'Just now',
    read: false,
  };
}

function buildFallbackAccountFromUser(user: User): StoredAccountData {
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const rawName =
    typeof meta.username === 'string' && meta.username.trim()
      ? meta.username
      : user.email?.split('@')[0] || 'Player';
  const fallbackName = normalizeUsername(rawName) || 'Player';
  return mapSupabaseRowToStoredAccount(
    {
      id: user.id,
      username: fallbackName,
      country: typeof meta.country === 'string' ? meta.country : 'US',
      elo: 1200,
      puzzle_elo: 1200,
      wins: 0,
      losses: 0,
      bio: '',
      title: '',
      username_color:
        typeof meta.usernameColor === 'string' ? meta.usernameColor : '#ffffff',
      username_font:
        typeof meta.usernameFont === 'string' ? meta.usernameFont : 'default',
      banner_gradient: 'Slate',
      avatar_url: '',
    },
    { isCurrentUser: true, metadata: meta }
  );
}

export default function App() {
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [sessionUser, setSessionUser] = useState<User | null>(null);
  const [activeAccount, setActiveAccount] = useState<StoredAccountData | null>(
    null
  );
  const [leaderboardAccounts, setLeaderboardAccounts] = useState<
    StoredAccountData[]
  >([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [chatRooms, setChatRooms] = useState<ChatRoom[]>([]);
  const [activeChatRoomId, setActiveChatRoomId] = useState<string | null>(null);
  const [chatMessagesByRoom, setChatMessagesByRoom] = useState<
    Record<string, ChatMessage[]>
  >({});
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(
    () => new Set()
  );
  const [socialError, setSocialError] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [playLaunchIntent, setPlayLaunchIntent] =
    useState<PlayLaunchIntent | null>(null);
  const [focusedLearnMatchId, setFocusedLearnMatchId] = useState<string | null>(
    null
  );
  const [preselectedShareMatchId, setPreselectedShareMatchId] = useState<
    string | null
  >(null);
  const [analysisMatch, setAnalysisMatch] = useState<MatchRecord | null>(null);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [selectedPlayerModal, setSelectedPlayerModal] =
    useState<PlayerModalTarget | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const activeAccountRef = useRef<StoredAccountData | null>(null);
  activeAccountRef.current = activeAccount;
  const activeChatRoomIdRef = useRef<string | null>(null);
  activeChatRoomIdRef.current = activeChatRoomId;
  const hydratingUserIdRef = useRef<string | null>(null);

  const refreshSharedData = useCallback(
    async (currentUserId?: string) => {
      if (!currentUserId) return;
      const [profilesRes, clubsRes, messagesRes, friendshipsRes, roomsRes] =
        await Promise.all([
          fetchLeaderboardProfiles(),
          fetchClubsRaw(),
          fetchCommunityMessagesRaw(),
          fetchFriendshipsForUser(currentUserId),
          fetchChatRoomsForUser(currentUserId),
        ]);

      const nextClubs = clubsRes.data.map(mapClubRowToClub);
      if (!clubsRes.error) {
        setClubs((prev) => {
          const prevMap = new Map(prev.map((c) => [c.id, c]));
          return nextClubs.map((c) => {
            const existing = prevMap.get(c.id);
            return existing
              ? {
                  ...c,
                  announcements: existing.announcements || [],
                  chatMessages: existing.chatMessages || [],
                }
              : c;
          });
        });
      }

      const clubTagMap = new Map(nextClubs.map((c) => [c.id, c.tag]));
      const mappedAccounts: StoredAccountData[] = profilesRes.data.map((row) =>
        mapSupabaseRowToStoredAccount(row, {
          isCurrentUser: row.id === currentUserId,
          existing:
            row.id === currentUserId ? activeAccountRef.current : null,
        })
      );

      if (!profilesRes.error) {
        setLeaderboardAccounts(mappedAccounts);
      }

      const profilesById = new Map<string, StoredAccountData>(
        mappedAccounts.map((a) => [a.id, a])
      );
      if (activeAccountRef.current) {
        profilesById.set(activeAccountRef.current.id, activeAccountRef.current);
      }

      if (!messagesRes.error) {
        setPosts((prev) => {
          const prevLikesMap = new Map(
            prev.map((p) => [p.id, { likedByUser: p.likedByUser, comments: p.comments }])
          );
          return messagesRes.data.map((row) => {
            const mapped = mapCommunityRowToPost(row, profilesById, clubTagMap);
            const prevMeta = prevLikesMap.get(mapped.id);
            return prevMeta
              ? {
                  ...mapped,
                  likedByUser: prevMeta.likedByUser,
                  comments:
                    mapped.comments.length > 0
                      ? mapped.comments
                      : prevMeta.comments,
                }
              : mapped;
          });
        });
      }

      if (!friendshipsRes.error) {
        const seenFriendIds = new Set<string>();
        const resolvedFriends: FriendRecord[] = [];
        for (const row of friendshipsRes.data) {
          const otherId: string =
            row.user_id === currentUserId ? row.friend_id : row.user_id;
          if (!otherId || otherId === currentUserId || seenFriendIds.has(otherId)) {
            continue;
          }
          seenFriendIds.add(otherId);
          const acc = profilesById.get(otherId);
          if (!acc) continue;
          const p = acc.profile;
          const winRate =
            p.gamesPlayed > 0
              ? Math.round((p.gamesWon / p.gamesPlayed) * 100)
              : 0;
          resolvedFriends.push({
            id: acc.id,
            username: p.username,
            avatar: p.avatar,
            countryCode: p.countryCode,
            countryFlag: p.countryFlag,
            countryName: p.countryName,
            elo: p.elo,
            equippedTag: p.equippedTag,
            clubTag: p.clubId ? clubTagMap.get(p.clubId) || null : null,
            usernameColor: p.usernameColor,
            usernameFont: p.usernameFont,
            winRate,
            winStreak: p.currentStreak,
            gamesPlayed: p.gamesPlayed,
            addedAt: row.created_at || new Date().toISOString(),
            friendshipId: row.id,
            status: row.status === 'pending' ? 'pending' : 'accepted',
          });
        }
        setActiveAccount((prev) =>
          prev && prev.id === currentUserId
            ? {
                ...prev,
                profile: {
                  ...prev.profile,
                  friends: resolvedFriends,
                },
              }
            : prev
        );
      }

      if (!roomsRes.error) {
        setChatRooms(roomsRes.data);
        if (!activeChatRoomIdRef.current && roomsRes.data.length > 0) {
          setActiveChatRoomId(roomsRes.data[0].id);
        }
      }
    },
    []
  );

  const hydrateUserSession = useCallback(
    async (user: User, options?: { restoreBoard?: boolean }) => {
      if (hydratingUserIdRef.current === user.id) return;
      hydratingUserIdRef.current = user.id;
      try {
        setSessionUser(user);
        const { data: row } = await fetchProfileById(user.id);
        const baseAccount = row
          ? mapSupabaseRowToStoredAccount(row, {
              isCurrentUser: true,
              metadata: (user.user_metadata || {}) as Record<string, unknown>,
              existing:
                activeAccountRef.current?.id === user.id
                  ? activeAccountRef.current
                  : null,
            })
          : buildFallbackAccountFromUser(user);

        if (options?.restoreBoard !== false) {
          const sessionBoard = loadSessionBoard(user.id);
          if (sessionBoard.activeGame) {
            baseAccount.activeGame = sessionBoard.activeGame;
            if (
              !sessionBoard.activeGame.completedMatch &&
              !sessionBoard.activeGame.blitzSummary
            ) {
              setActiveTab(sessionBoard.activeTab || 'play');
            }
          }
        }

        setActiveAccount(baseAccount);
        await refreshSharedData(user.id);
      } finally {
        hydratingUserIdRef.current = null;
      }
    },
    [refreshSharedData]
  );

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!mounted) return;
        if (data.session?.user) {
          await hydrateUserSession(data.session.user, { restoreBoard: true });
        }
      } finally {
        if (mounted) {
          setAuthLoading(false);
        }
      }
    };
    void init();

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!mounted) return;
        if (event === 'SIGNED_OUT' || !session?.user) {
          setSessionUser(null);
          setActiveAccount(null);
          return;
        }
        if (
          event === 'SIGNED_IN' ||
          event === 'TOKEN_REFRESHED' ||
          event === 'USER_UPDATED'
        ) {
          setSessionUser(session.user);
          if (
            activeAccountRef.current?.id !== session.user.id &&
            hydratingUserIdRef.current !== session.user.id
          ) {
            void hydrateUserSession(session.user, { restoreBoard: true });
          }
        }
      }
    );

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [hydrateUserSession]);

  // Live updates for Leaderboard, Community Messages, Clubs, Friendships, and Chat
  useEffect(() => {
    if (!sessionUser) return;
    const channel = supabase
      .channel('werdull-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => {
          void refreshSharedData(sessionUser.id);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'community_messages' },
        () => {
          void refreshSharedData(sessionUser.id);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'clubs' },
        () => {
          void refreshSharedData(sessionUser.id);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friendships' },
        () => {
          void refreshSharedData(sessionUser.id);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_rooms' },
        () => {
          void refreshSharedData(sessionUser.id);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_messages' },
        async (payload) => {
          const roomId =
            (payload.new as { room_id?: string } | null)?.room_id ||
            activeChatRoomIdRef.current;
          if (roomId && roomId === activeChatRoomIdRef.current) {
            const res = await fetchChatMessagesForRoom(roomId);
            if (!res.error) {
              setChatMessagesByRoom((prev) => ({
                ...prev,
                [roomId]: res.data,
              }));
            }
          }
        }
      )
      .subscribe();

    const presenceChannel = supabase.channel('werdull-presence', {
      config: { presence: { key: sessionUser.id } },
    });

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        setOnlineUserIds(new Set(Object.keys(state)));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({
            user_id: sessionUser.id,
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
      void supabase.removeChannel(presenceChannel);
    };
  }, [refreshSharedData, sessionUser]);

  // Load messages whenever the user selects a chat room
  useEffect(() => {
    if (!sessionUser || !activeChatRoomId) return;
    let cancelled = false;
    setLoadingMessages(true);
    void fetchChatMessagesForRoom(activeChatRoomId).then((res) => {
      if (cancelled) return;
      setLoadingMessages(false);
      if (res.error) {
        setSocialError(res.error);
        return;
      }
      setChatMessagesByRoom((prev) => ({
        ...prev,
        [activeChatRoomId]: res.data,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [activeChatRoomId, sessionUser]);

  // Keep active in-progress board state in sessionStorage so refreshing mid-game never loses the board
  useEffect(() => {
    if (!activeAccount) return;
    saveSessionBoard(
      activeAccount.id,
      activeAccount.activeGame ?? null,
      activeTab
    );
  }, [activeAccount, activeAccount?.activeGame, activeTab]);

  const activeTheme = activeAccount?.theme || DEFAULT_THEME_SETTINGS;

  // Apply live CSS custom properties and Website Interface Skin attributes
  useEffect(() => {
    const skinId = normalizeUiThemeId(activeTheme.uiTheme);
    const ui = UI_THEMES[skinId] || UI_THEMES['classic-wordle-ui'];
    const root = document.documentElement;
    root.setAttribute('data-skin', skinId);
    root.style.setProperty('--bg-canvas', ui.bgCanvas);
    root.style.setProperty('--bg-sidebar', ui.bgSidebar);
    root.style.setProperty('--bg-surface', ui.bgSurface);
    root.style.setProperty('--bg-elevated', ui.bgElevated);
    root.style.setProperty('--border-subtle', ui.borderSubtle);
    root.style.setProperty('--text-primary', ui.textPrimary);
    root.style.setProperty('--text-secondary', ui.textSecondary);
    root.style.setProperty('--text-muted', ui.textMuted);
    root.style.setProperty('--accent', activeTheme.accentHex);
    root.style.setProperty(
      '--accent-text',
      getContrastTextHex(activeTheme.accentHex)
    );
    root.style.setProperty('--tile-correct', activeTheme.correctHex);
    root.style.setProperty('--tile-present', activeTheme.presentHex);
    root.style.setProperty('--tile-absent', activeTheme.absentHex);
    root.style.setProperty('--font-display', ui.fontDisplay);
    root.style.setProperty('--font-sans', ui.fontSans);
    root.style.setProperty('--card-radius', ui.cardRadius);
    root.style.setProperty('--btn-radius', ui.btnRadius);

    if (ui.isLight) {
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
    }
  }, [activeTheme]);

  const banned = activeAccount
    ? isUserBanned(activeAccount.moderation, nowMs)
    : false;

  const hasTickingActiveGame = Boolean(
    activeAccount?.activeGame &&
      !activeAccount.activeGame.completedMatch &&
      !activeAccount.activeGame.blitzSummary &&
      ((activeAccount.activeGame.format !== 'blitz' &&
        activeAccount.activeGame.rated) ||
        (activeAccount.activeGame.format === 'blitz' &&
          activeAccount.activeGame.blitzActive))
  );

  useEffect(() => {
    const needsTick =
      banned ||
      activeTab === 'tournaments' ||
      activeTab === 'profile' ||
      hasTickingActiveGame;
    if (!needsTick) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
      setActiveAccount((prev) => {
        if (!prev?.activeGame) return prev;
        const ag = prev.activeGame;
        if (ag.completedMatch || ag.blitzSummary) return prev;

        if (ag.format !== 'blitz' && ag.rated && ag.rankedSecondsLeft > 0) {
          return {
            ...prev,
            activeGame: {
              ...ag,
              rankedSecondsLeft: Math.max(0, ag.rankedSecondsLeft - 1),
            },
          };
        }

        if (ag.format === 'blitz' && ag.blitzActive && ag.blitzSecondsLeft > 0) {
          return {
            ...prev,
            activeGame: {
              ...ag,
              blitzSecondsLeft: Math.max(0, ag.blitzSecondsLeft - 1),
            },
          };
        }

        return prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTab, banned, hasTickingActiveGame]);

  const persistProfileAndMeta = useCallback(
    async (
      userId: string,
      nextProfile: PlayerProfile,
      nextTheme?: ThemeSettings
    ) => {
      const { ok } = await syncProfileToSupabase(userId, nextProfile);
      if (ok) {
        void refreshSharedData(userId);
      }
      // Keep lightweight UI preferences & placement count synced on Supabase Auth user metadata
      void supabase.auth
        .updateUser({
          data: {
            username: normalizeUsername(nextProfile.username),
            usernameColor: nextProfile.usernameColor || '#ffffff',
            usernameFont: normalizeUsernameFontId(nextProfile.usernameFont),
            country: nextProfile.countryCode,
            clubId: nextProfile.clubId,
            placementMatchesPlayed: nextProfile.placementMatchesPlayed,
            soundEnabled: nextProfile.soundEnabled,
            hardModeDefault: nextProfile.hardModeDefault,
            swapEnterBackspace: nextProfile.swapEnterBackspace,
            preferredWordLength: nextProfile.preferredWordLength,
            unlockedAchievements: nextProfile.unlockedAchievements,
            pinnedAchievements: nextProfile.pinnedAchievements || [],
            ...(nextTheme ? { theme: nextTheme } : {}),
          },
        })
        .catch(() => {});
    },
    [refreshSharedData]
  );

  const updateActiveAccount = useCallback(
    (updater: (account: StoredAccountData) => StoredAccountData) => {
      setActiveAccount((prev) => {
        if (!prev) return prev;
        return updater(prev);
      });
    },
    []
  );

  const existingAccountNames = useMemo(
    () => leaderboardAccounts.map((a) => a.username),
    [leaderboardAccounts]
  );

  const handleSignUp = useCallback(
    async (payload: {
      username: string;
      password: string;
      country: CountryOption;
    }): Promise<{ ok: boolean; error?: string }> => {
      const cleanUsername = normalizeUsername(payload.username);
      const check = checkUsernameAvailability(
        cleanUsername,
        leaderboardAccounts.map((a) => a.username)
      );
      if (!check.valid || !check.available) {
        return {
          ok: false,
          error: check.error || 'Username is already taken',
        };
      }

      const takenRemote = await isUsernameTakenInProfiles(cleanUsername);
      if (takenRemote) {
        return { ok: false, error: 'Username is already taken' };
      }

      const authEmail = toWerdullAuthEmail(cleanUsername);
      const { data, error } = await supabase.auth.signUp({
        email: authEmail,
        password: payload.password,
        options: {
          data: {
            username: cleanUsername,
            usernameFont: 'default',
            country: payload.country.code,
            placementMatchesPlayed: 0,
          },
        },
      });

      if (error || !data.user) {
        const msg = error?.message || 'Unable to create account.';
        if (msg.toLowerCase().includes('already registered')) {
          return { ok: false, error: 'Username is already taken' };
        }
        return { ok: false, error: msg };
      }

      const { data: insertedRow } = await insertInitialProfile({
        id: data.user.id,
        username: cleanUsername,
        country: payload.country.code,
      });

      const createdAccount = insertedRow
        ? mapSupabaseRowToStoredAccount(insertedRow, {
            isCurrentUser: true,
            metadata: {
              username: cleanUsername,
              usernameFont: 'default',
              country: payload.country.code,
              placementMatchesPlayed: 0,
            },
          })
        : buildFallbackAccountFromUser(data.user);

      setSessionUser(data.user);
      setActiveAccount(createdAccount);
      setActiveTab('home');
      void refreshSharedData(data.user.id);
      return { ok: true };
    },
    [leaderboardAccounts, refreshSharedData]
  );

  const handleLogIn = useCallback(
    async (payload: {
      identifier: string;
      password: string;
      twoFactorCode?: string;
    }): Promise<{ ok: boolean; error?: string; requires2fa?: boolean }> => {
      const email = toWerdullAuthEmail(payload.identifier);
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: payload.password,
      });

      if (error || !data.user) {
        return {
          ok: false,
          error: 'Invalid username/email or password.',
        };
      }

      const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
      const twoFaEnabled = Boolean(meta.twoFactorEnabled);
      const twoFaSecret =
        typeof meta.twoFactorSecret === 'string' ? meta.twoFactorSecret : '';

      if (twoFaEnabled && twoFaSecret) {
        const candidate = (payload.twoFactorCode || '').trim();
        if (!candidate) {
          await supabase.auth.signOut();
          return { ok: false, requires2fa: true };
        }
        const backupCodes = Array.isArray(meta.backupCodes)
          ? (meta.backupCodes as string[])
          : [];
        const totpValid = verifyTotpCode(twoFaSecret, candidate);
        const backupCheck = totpValid
          ? { valid: false, remaining: backupCodes }
          : consumeBackupCode(backupCodes, candidate);
        if (!totpValid && !backupCheck.valid) {
          await supabase.auth.signOut();
          return {
            ok: false,
            requires2fa: true,
            error: 'Invalid 6-digit authenticator or backup code.',
          };
        }
        if (backupCheck.valid) {
          void supabase.auth.updateUser({
            data: { backupCodes: backupCheck.remaining },
          });
        }
      }

      await hydrateUserSession(data.user, { restoreBoard: true });
      setActiveTab('home');
      return { ok: true };
    },
    [hydrateUserSession]
  );

  const handleLogOut = useCallback(async () => {
    setShowNotifications(false);
    setSelectedPlayerModal(null);
    setAnalysisMatch(null);
    setChatRooms([]);
    setActiveChatRoomId(null);
    setChatMessagesByRoom({});
    setOnlineUserIds(new Set());
    setSocialError(null);
    clearSessionBoard();
    setActiveAccount(null);
    setSessionUser(null);
    await supabase.auth.signOut();
  }, []);

  const userClub = useMemo(
    () =>
      activeAccount
        ? clubs.find((c) => c.id === activeAccount.profile.clubId) || null
        : null,
    [activeAccount, clubs]
  );

  const friendUsernames = useMemo(
    () =>
      new Set(
        (activeAccount?.profile.friends || []).map((f) =>
          f.username.toLowerCase()
        )
      ),
    [activeAccount?.profile.friends]
  );

  const unreadNotificationsCount = useMemo(
    () =>
      (activeAccount?.notifications || []).filter((n) => !n.read).length,
    [activeAccount?.notifications]
  );

  const handleUpdateActiveGame = useCallback(
    (
      updater:
        | ActiveGameSession
        | null
        | ((prev: ActiveGameSession | null) => ActiveGameSession | null)
    ) => {
      updateActiveAccount((acc) => {
        const nextGame =
          typeof updater === 'function'
            ? updater(acc.activeGame ?? null)
            : updater;
        return {
          ...acc,
          activeGame: nextGame,
        };
      });
    },
    [updateActiveAccount]
  );

  const handleCompleteMatch = useCallback(
    (result: {
      mode: GameMode;
      wordEntry: WordEntry;
      wordLength: WordLength;
      guesses: string[];
      evaluations: TileStatus[][];
      won: boolean;
      resigned?: boolean;
      timedOut?: boolean;
      tabSwitchCount?: number;
      durationMs?: number;
      hintsUsed?: number;
      tournamentId?: string;
      hardMode: boolean;
      isDailyChallenge?: boolean;
      dailyDate?: string;
      challengeCode?: string;
    }): MatchRecord => {
      const currentAccount = activeAccountRef.current;
      const currentProfile = currentAccount?.profile || INITIAL_PLAYER_PROFILE;
      const {
        mode,
        wordEntry,
        wordLength,
        guesses,
        evaluations,
        won,
        resigned,
        timedOut,
        tabSwitchCount,
        durationMs,
        hintsUsed,
        tournamentId,
        hardMode,
        isDailyChallenge,
        dailyDate,
        challengeCode,
      } = result;

      const isRanked = mode === 'ranked';
      const isPlacement = isRanked && currentProfile.placementMatchesPlayed < 3;
      const placementStep = isPlacement
        ? currentProfile.placementMatchesPlayed + 1
        : undefined;

      const forcedMateBonus = detectForcedMate(
        wordEntry.word,
        guesses,
        evaluations,
        won
      );

      const eloBefore = currentProfile.elo;
      const { eloDelta, eloAfter } = isRanked
        ? calculateEloDelta({
            playerElo: eloBefore,
            wordRating: wordEntry.rating,
            won,
            guessesUsed: Math.max(1, guesses.length),
            isPlacement,
            placementIndex: currentProfile.placementMatchesPlayed,
            forcedMateBonus,
          })
        : { eloDelta: 0, eloAfter: eloBefore };

      const record: MatchRecord = {
        id: `match_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        mode,
        secretWord: wordEntry.word,
        wordLength,
        maxGuesses: wordLength === 7 ? 7 : 6,
        wordTier: wordEntry.tier,
        wordRating: wordEntry.rating,
        guesses,
        evaluations,
        won,
        resigned: Boolean(resigned),
        timedOut: Boolean(timedOut),
        tabSwitchCount: tabSwitchCount || 0,
        durationMs,
        forcedMateBonus: isRanked ? forcedMateBonus : forcedMateBonus && won,
        hintsUsed: hintsUsed || 0,
        tournamentId,
        hardMode,
        eloBefore,
        eloAfter,
        eloDelta,
        isPlacement,
        placementStep,
        isDailyChallenge: Boolean(isDailyChallenge),
        dailyDate,
        challengeCode,
        playedAt: new Date().toISOString(),
      };

      if (tournamentId) {
        setTournaments((prev) =>
          prev.map((t) =>
            t.id === tournamentId
              ? recordTournamentMatchResult({
                  tournament: t,
                  username: currentProfile.username,
                  won,
                  guessesUsed: Math.max(1, guesses.length),
                })
              : t
          )
        );
      }

      updateActiveAccount((acc) => {
        const prevProfile = acc.profile;
        const nextDist = { ...prevProfile.guessDistribution };
        if (won && guesses.length >= 1 && guesses.length <= 7) {
          const slot = guesses.length as 1 | 2 | 3 | 4 | 5 | 6 | 7;
          nextDist[slot] = (nextDist[slot] || 0) + 1;
        }
        const nextStreak = won ? prevProfile.currentStreak + 1 : 0;
        const nextBestStreak = Math.max(prevProfile.bestStreak, nextStreak);
        const nextRankedStreak = isRanked
          ? won
            ? prevProfile.currentRankedStreak + 1
            : 0
          : prevProfile.currentRankedStreak;
        const nextBestRankedStreak = Math.max(
          prevProfile.bestRankedStreak,
          nextRankedStreak
        );

        const nextPlacementCount = isPlacement
          ? prevProfile.placementMatchesPlayed + 1
          : prevProfile.placementMatchesPlayed;
        const nextPlacementResults = isPlacement
          ? [...prevProfile.placementResults, won]
          : prevProfile.placementResults;

        let nextEloHistory = prevProfile.eloHistory || [];
        if (isRanked && nextPlacementCount >= 3) {
          if (prevProfile.placementMatchesPlayed < 3) {
            nextEloHistory = [{ label: 'Placed', elo: eloAfter }];
          } else {
            nextEloHistory = [
              ...nextEloHistory,
              { label: `#${nextEloHistory.length + 1}`, elo: eloAfter },
            ].slice(-30);
          }
        }

        const nextProfileBase: PlayerProfile = {
          ...prevProfile,
          elo: isRanked ? eloAfter : prevProfile.elo,
          peakElo: isRanked
            ? nextPlacementCount >= 3
              ? Math.max(
                  prevProfile.placementMatchesPlayed < 3
                    ? eloAfter
                    : prevProfile.peakElo,
                  eloAfter
                )
              : prevProfile.peakElo
            : prevProfile.peakElo,
          placementMatchesPlayed: nextPlacementCount,
          placementResults: nextPlacementResults,
          gamesPlayed: prevProfile.gamesPlayed + 1,
          gamesWon: prevProfile.gamesWon + (won ? 1 : 0),
          rankedWins: prevProfile.rankedWins + (isRanked && won ? 1 : 0),
          hardModeRankedWins:
            prevProfile.hardModeRankedWins +
            (isRanked && won && hardMode ? 1 : 0),
          heptadRankedWins:
            prevProfile.heptadRankedWins +
            (isRanked && won && wordLength === 7 ? 1 : 0),
          currentStreak: nextStreak,
          bestStreak: nextBestStreak,
          currentRankedStreak: nextRankedStreak,
          bestRankedStreak: nextBestRankedStreak,
          guessDistribution: nextDist,
          eloHistory: nextEloHistory,
          dailyChallengeCompletedDate:
            isDailyChallenge && dailyDate
              ? dailyDate
              : prevProfile.dailyChallengeCompletedDate,
          dailyChallengeWon:
            isDailyChallenge && dailyDate ? won : prevProfile.dailyChallengeWon,
          dailyChallengeGuesses:
            isDailyChallenge && dailyDate
              ? guesses.length
              : prevProfile.dailyChallengeGuesses,
        };

        const unlockedAchievements = evaluateAchievements(
          nextProfileBase,
          record
        );
        const newlyUnlocked = unlockedAchievements.filter(
          (id) => !prevProfile.unlockedAchievements.includes(id)
        );
        const achievementNotifs = newlyUnlocked.map((id) => {
          const def = ACHIEVEMENT_DEFINITIONS.find((d) => d.id === id);
          return makeNotification(
            'achievement',
            `Title Unlocked: [${def?.tag || id}]`,
            def?.description || 'You earned a new prestige title!'
          );
        });

        const placementNotif =
          isPlacement && nextPlacementCount === 3
            ? [
                makeNotification(
                  'system',
                  `Placements Complete: ${eloAfter} Elo`,
                  `Your initial Werdull rating is calibrated at ${eloAfter} Elo. Welcome to Ranked play!`
                ),
              ]
            : [];

        const finalProfile: PlayerProfile = {
          ...nextProfileBase,
          unlockedAchievements,
        };

        void persistProfileAndMeta(acc.id, finalProfile);

        return {
          ...acc,
          profile: finalProfile,
          matches: [record, ...acc.matches],
          notifications: [
            ...achievementNotifs,
            ...placementNotif,
            ...acc.notifications,
          ].slice(0, 40),
        };
      });

      return record;
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handleCompleteBotMatch = useCallback(
    (payload: Omit<MatchRecord, 'id' | 'playedAt'>): MatchRecord => {
      const record: MatchRecord = {
        ...payload,
        id: `bot_match_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        playedAt: new Date().toISOString(),
      };
      const isDraw = !payload.won && !payload.botWon;
      const playerRaceWon =
        payload.won &&
        (!payload.botWon ||
          payload.guesses.length <= (payload.botGuessesCount || 7));

      updateActiveAccount((acc) => {
        const nextProfileBase: PlayerProfile = {
          ...acc.profile,
          gamesPlayed: acc.profile.gamesPlayed + 1,
          gamesWon: acc.profile.gamesWon + (playerRaceWon ? 1 : 0),
          draws: acc.profile.draws + (isDraw ? 1 : 0),
        };
        const unlockedAchievements = evaluateAchievements(
          nextProfileBase,
          record
        );
        const newlyUnlocked = unlockedAchievements.filter(
          (id) => !acc.profile.unlockedAchievements.includes(id)
        );
        const achievementNotifs = newlyUnlocked.map((id) => {
          const def = ACHIEVEMENT_DEFINITIONS.find((d) => d.id === id);
          return makeNotification(
            'achievement',
            `Title Unlocked: [${def?.tag || id}]`,
            def?.description || 'You earned a new prestige title!'
          );
        });
        const finalProfile: PlayerProfile = {
          ...nextProfileBase,
          unlockedAchievements,
        };
        void persistProfileAndMeta(acc.id, finalProfile);

        return {
          ...acc,
          profile: finalProfile,
          matches: [record, ...acc.matches],
          notifications: [...achievementNotifs, ...acc.notifications].slice(
            0,
            40
          ),
        };
      });
      return record;
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handleCompleteBlitzRun = useCallback(
    (payload: {
      score: number;
      wordsLog: BlitzWordResult[];
      rated?: boolean;
      tournamentId?: string;
    }): BlitzSummary => {
      const currentProfile =
        activeAccountRef.current?.profile || INITIAL_PLAYER_PROFILE;
      const isRated = payload.rated !== false;
      const eloBefore = currentProfile.blitzElo;
      const delta = isRated
        ? payload.score === 0
          ? -14
          : Math.max(-10, Math.round((payload.score - 2) * 9 + 6))
        : 0;
      const eloAfter = Math.max(500, eloBefore + delta);
      const isNewBest = payload.score > currentProfile.blitzBestScore;

      if (payload.tournamentId) {
        setTournaments((prev) =>
          prev.map((t) =>
            t.id === payload.tournamentId
              ? recordTournamentMatchResult({
                  tournament: t,
                  username: currentProfile.username,
                  won: payload.score > 0,
                  guessesUsed: Math.max(1, 6 - Math.min(4, payload.score)),
                })
              : t
          )
        );
      }

      updateActiveAccount((acc) => {
        const nextProfileBase: PlayerProfile = {
          ...acc.profile,
          blitzElo: eloAfter,
          blitzBestScore: Math.max(acc.profile.blitzBestScore, payload.score),
          blitzGamesPlayed: acc.profile.blitzGamesPlayed + 1,
        };
        const unlockedAchievements = evaluateAchievements(nextProfileBase);
        const newlyUnlocked = unlockedAchievements.filter(
          (id) => !acc.profile.unlockedAchievements.includes(id)
        );
        const achievementNotifs = newlyUnlocked.map((id) => {
          const def = ACHIEVEMENT_DEFINITIONS.find((d) => d.id === id);
          return makeNotification(
            'achievement',
            `Title Unlocked: [${def?.tag || id}]`,
            def?.description || 'You earned a new prestige title!'
          );
        });
        const finalProfile: PlayerProfile = {
          ...nextProfileBase,
          unlockedAchievements,
        };
        void persistProfileAndMeta(acc.id, finalProfile);

        return {
          ...acc,
          profile: finalProfile,
          notifications: [...achievementNotifs, ...acc.notifications].slice(
            0,
            40
          ),
        };
      });

      return {
        score: payload.score,
        eloBefore,
        eloAfter,
        eloDelta: eloAfter - eloBefore,
        isNewBest,
        wordsLog: payload.wordsLog,
      };
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  // Resolve active game timeouts even when user is viewing another tab
  const timeoutGuardRef = useRef<string | null>(null);
  useEffect(() => {
    const ag = activeAccount?.activeGame;
    if (!ag || ag.completedMatch || ag.blitzSummary) {
      timeoutGuardRef.current = null;
      return;
    }

    if (ag.format !== 'blitz' && ag.rated && ag.rankedSecondsLeft <= 0) {
      if (timeoutGuardRef.current === `${ag.gameId}:ranked`) return;
      timeoutGuardRef.current = `${ag.gameId}:ranked`;
      const secret = decodeSecretWord({
        cipherHex: ag.targetToken.cipherHex,
        salt: ag.targetToken.salt,
      });
      const wordEntry =
        getAnswerPoolByLength(ag.wordLength).find((w) => w.word === secret) || {
          word: secret,
          tier: ag.targetTier,
          rating: ag.targetRating,
          hint: ag.targetHint,
        };
      const record = handleCompleteMatch({
        mode: 'ranked',
        wordEntry,
        wordLength: ag.wordLength,
        guesses: ag.guesses,
        evaluations: ag.evaluations,
        won: false,
        timedOut: true,
        tabSwitchCount: ag.tabSwitchCount,
        durationMs: Date.now() - ag.startedAtMs,
        hintsUsed: ag.hintsUsed,
        tournamentId: ag.tournamentId,
        hardMode: ag.hardMode,
        isDailyChallenge: ag.format === 'daily',
        dailyDate:
          ag.format === 'daily'
            ? new Date().toISOString().slice(0, 10)
            : undefined,
      });
      handleUpdateActiveGame((prev) =>
        prev && prev.gameId === ag.gameId
          ? { ...prev, completedMatch: record }
          : prev
      );
      return;
    }

    if (ag.format === 'blitz' && ag.blitzActive && ag.blitzSecondsLeft <= 0) {
      if (timeoutGuardRef.current === `${ag.gameId}:blitz`) return;
      timeoutGuardRef.current = `${ag.gameId}:blitz`;
      const summary = handleCompleteBlitzRun({
        score: ag.blitzScore,
        wordsLog: ag.blitzLog,
        rated: ag.rated,
        tournamentId: ag.tournamentId,
      });
      handleUpdateActiveGame((prev) =>
        prev && prev.gameId === ag.gameId
          ? { ...prev, blitzActive: false, blitzSummary: summary }
          : prev
      );
    }
  }, [
    activeAccount?.activeGame,
    handleCompleteBlitzRun,
    handleCompleteMatch,
    handleUpdateActiveGame,
  ]);

  const handleCompletePuzzle = useCallback(
    (payload: {
      puzzle: TacticalPuzzle;
      solved: boolean;
      ratingDelta: number;
    }) => {
      updateActiveAccount((acc) => {
        const nextRating = Math.max(
          600,
          acc.profile.puzzleRating + payload.ratingDelta
        );
        const nextStreak = payload.solved
          ? acc.profile.puzzleCurrentStreak + 1
          : 0;
        const nextBest = Math.max(acc.profile.puzzleBestStreak, nextStreak);
        const nextProfile: PlayerProfile = {
          ...acc.profile,
          puzzleRating: nextRating,
          puzzlesSolved: acc.profile.puzzlesSolved + (payload.solved ? 1 : 0),
          puzzleCurrentStreak: nextStreak,
          puzzleBestStreak: nextBest,
        };
        void persistProfileAndMeta(acc.id, nextProfile);
        return {
          ...acc,
          profile: nextProfile,
        };
      });
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handleToggleSound = useCallback(() => {
    updateActiveAccount((acc) => {
      const nextProfile = {
        ...acc.profile,
        soundEnabled: !acc.profile.soundEnabled,
      };
      void persistProfileAndMeta(acc.id, nextProfile);
      return { ...acc, profile: nextProfile };
    });
  }, [persistProfileAndMeta, updateActiveAccount]);

  const handleToggleHardModeDefault = useCallback(() => {
    updateActiveAccount((acc) => {
      const nextProfile = {
        ...acc.profile,
        hardModeDefault: !acc.profile.hardModeDefault,
      };
      void persistProfileAndMeta(acc.id, nextProfile);
      return { ...acc, profile: nextProfile };
    });
  }, [persistProfileAndMeta, updateActiveAccount]);

  const handleChangePreferredLength = useCallback(
    (pref: LengthPreference) => {
      updateActiveAccount((acc) => {
        const nextProfile = {
          ...acc.profile,
          preferredWordLength: pref,
        };
        void persistProfileAndMeta(acc.id, nextProfile);
        return { ...acc, profile: nextProfile };
      });
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handleToggleSwapKeys = useCallback(() => {
    updateActiveAccount((acc) => {
      const nextProfile = {
        ...acc.profile,
        swapEnterBackspace: !acc.profile.swapEnterBackspace,
      };
      void persistProfileAndMeta(acc.id, nextProfile);
      return { ...acc, profile: nextProfile };
    });
  }, [persistProfileAndMeta, updateActiveAccount]);

  const handleUpdateProfile = useCallback(
    (updates: {
      username: string;
      avatar: string;
      bannerId: string;
      countryCode: string;
      countryFlag: string;
      countryName: string;
      usernameColor?: string;
      usernameFont?: UsernameFontId;
      bio?: string;
    }) => {
      const cleanUsername = normalizeUsername(updates.username);
      updateActiveAccount((acc) => {
        const nextProfile: PlayerProfile = {
          ...acc.profile,
          ...updates,
          username: cleanUsername,
          usernameFont: normalizeUsernameFontId(
            updates.usernameFont ?? acc.profile.usernameFont
          ),
        };
        void persistProfileAndMeta(acc.id, nextProfile);
        return {
          ...acc,
          username: cleanUsername,
          profile: nextProfile,
        };
      });
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handleTogglePinnedAchievement = useCallback(
    (id: AchievementId) => {
      updateActiveAccount((acc) => {
        if (!acc.profile.unlockedAchievements.includes(id)) return acc;
        const current = acc.profile.pinnedAchievements || [];
        const exists = current.includes(id);
        const nextPinned = exists
          ? current.filter((item) => item !== id)
          : current.length >= 3
          ? [...current.slice(1), id]
          : [...current, id];
        const nextProfile = {
          ...acc.profile,
          pinnedAchievements: nextPinned,
        };
        void persistProfileAndMeta(acc.id, nextProfile);
        return {
          ...acc,
          profile: nextProfile,
        };
      });
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handleUpdateAppearance = useCallback(
    (updates: {
      avatar: string;
      bannerId: string;
      usernameColor?: string;
      usernameFont?: UsernameFontId;
    }) => {
      updateActiveAccount((acc) => {
        const nextProfile = {
          ...acc.profile,
          ...updates,
          usernameFont: normalizeUsernameFontId(
            updates.usernameFont ?? acc.profile.usernameFont
          ),
        };
        void persistProfileAndMeta(acc.id, nextProfile);
        return {
          ...acc,
          profile: nextProfile,
        };
      });
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handleUpdateSecurity = useCallback(
    (updates: {
      email?: string;
      emailVerified?: boolean;
      twoFactorEnabled?: boolean;
      twoFactorSecret?: string;
      backupCodes?: string[];
    }) => {
      updateActiveAccount((acc) => {
        const nextProfile = {
          ...acc.profile,
          ...updates,
        };
        void supabase.auth
          .updateUser({
            data: {
              twoFactorEnabled: nextProfile.twoFactorEnabled,
              twoFactorSecret: nextProfile.twoFactorSecret,
              backupCodes: nextProfile.backupCodes,
            },
          })
          .catch(() => {});
        return {
          ...acc,
          profile: nextProfile,
        };
      });
    },
    [updateActiveAccount]
  );

  const handleChangePassword = useCallback(
    async (payload: {
      currentPassword: string;
      newPassword: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!sessionUser) {
        return { ok: false, error: 'No active session.' };
      }
      const loginEmail =
        sessionUser.email ||
        toWerdullAuthEmail(activeAccountRef.current?.username || '');
      const verify = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: payload.currentPassword,
      });
      if (verify.error) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      const { error: updateErr } = await supabase.auth.updateUser({
        password: payload.newPassword,
      });
      if (updateErr) {
        return { ok: false, error: updateErr.message };
      }
      return { ok: true };
    },
    [sessionUser]
  );

  const handleEquipTag = useCallback(
    (tag: AchievementId | null) => {
      updateActiveAccount((acc) => {
        const nextProfile = {
          ...acc.profile,
          equippedTag: tag,
        };
        void persistProfileAndMeta(acc.id, nextProfile);
        return {
          ...acc,
          profile: nextProfile,
        };
      });
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handleUpdateTheme = useCallback(
    (nextTheme: ThemeSettings) => {
      updateActiveAccount((acc) => {
        void persistProfileAndMeta(acc.id, acc.profile, nextTheme);
        return {
          ...acc,
          theme: nextTheme,
        };
      });
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handleJoinClub = useCallback(
    (clubId: string) => {
      const joinedClub = clubs.find((c) => c.id === clubId);
      updateActiveAccount((acc) => {
        const nextProfile = {
          ...acc.profile,
          clubId,
        };
        void persistProfileAndMeta(acc.id, nextProfile);
        return {
          ...acc,
          profile: nextProfile,
          notifications: joinedClub
            ? [
                makeNotification(
                  'club',
                  `Joined [${joinedClub.tag}] ${joinedClub.name}`,
                  'Your Ranked Elo now counts toward your club standings.'
                ),
                ...acc.notifications,
              ].slice(0, 40)
            : acc.notifications,
        };
      });
    },
    [clubs, persistProfileAndMeta, updateActiveAccount]
  );

  const handleLeaveClub = useCallback(() => {
    updateActiveAccount((acc) => {
      const nextProfile = {
        ...acc.profile,
        clubId: null,
      };
      void persistProfileAndMeta(acc.id, nextProfile);
      return {
        ...acc,
        profile: nextProfile,
      };
    });
  }, [persistProfileAndMeta, updateActiveAccount]);

  const handleCreateClub = useCallback(
    async (payload: {
      name: string;
      tag: string;
      emblemId: ClubEmblemId;
      colorHex: string;
      description: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (!activeAccountRef.current) {
        return { ok: false, error: 'Log in to create a club.' };
      }
      const userId = activeAccountRef.current.id;
      const { data, error } = await createClubInSupabase({
        userId,
        name: payload.name,
        tag: payload.tag,
        emblemId: payload.emblemId,
        colorHex: payload.colorHex,
        description: payload.description,
      });

      if (error) {
        return { ok: false, error };
      }

      const newClub: Club = data
        ? mapClubRowToClub(data)
        : {
            id: `club_${Date.now()}`,
            name: payload.name,
            tag: payload.tag,
            emblemId: payload.emblemId,
            colorHex: payload.colorHex,
            description: payload.description,
            seedMemberCount: 0,
            seedCombinedElo: 0,
            isUserCreated: true,
            announcements: [],
            chatMessages: [],
          };

      setClubs((prev) => [newClub, ...prev.filter((c) => c.id !== newClub.id)]);
      updateActiveAccount((acc) => {
        const nextProfile = { ...acc.profile, clubId: newClub.id };
        void persistProfileAndMeta(acc.id, nextProfile);
        return {
          ...acc,
          profile: nextProfile,
          notifications: [
            makeNotification(
              'club',
              `Founded [${newClub.tag}] ${newClub.name}`,
              'Your club is live on the Clubs leaderboard.'
            ),
            ...acc.notifications,
          ].slice(0, 40),
        };
      });
      return { ok: true };
    },
    [persistProfileAndMeta, updateActiveAccount]
  );

  const handlePostClubAnnouncement = useCallback(
    (clubId: string, title: string, body: string): boolean => {
      if (!activeAccount) return false;
      const now = Date.now();
      setNowMs(now);
      if (isUserBanned(activeAccount.moderation, now)) return false;

      const scan = scanContentForViolations(`${title} ${body}`);
      if (scan.flagged) {
        const { nextState, latestOffense } = applyModerationPenalty(
          activeAccount.moderation,
          scan,
          title,
          now
        );
        updateActiveAccount((acc) => ({
          ...acc,
          moderation: nextState,
          notifications: [
            makeNotification(
              'moderation',
              `Moderation Alert: ${latestOffense.actionTaken}`,
              `Club announcement blocked (${scan.category}).`
            ),
            ...acc.notifications,
          ].slice(0, 40),
        }));
        return false;
      }

      const item: ClubAnnouncement = {
        id: `ann_${now}`,
        authorName: activeAccount.profile.username,
        authorTag: activeAccount.profile.equippedTag,
        title,
        body,
        createdAt: 'Just now',
      };

      setClubs((prev) =>
        prev.map((c) =>
          c.id === clubId
            ? { ...c, announcements: [item, ...(c.announcements || [])] }
            : c
        )
      );
      return true;
    },
    [activeAccount, updateActiveAccount]
  );

  const handlePostClubChat = useCallback(
    (clubId: string, text: string): boolean => {
      if (!activeAccount) return false;
      const now = Date.now();
      setNowMs(now);
      if (isUserBanned(activeAccount.moderation, now)) return false;

      const scan = scanContentForViolations(text);
      if (scan.flagged) {
        const { nextState, latestOffense } = applyModerationPenalty(
          activeAccount.moderation,
          scan,
          text,
          now
        );
        updateActiveAccount((acc) => ({
          ...acc,
          moderation: nextState,
          notifications: [
            makeNotification(
              'moderation',
              `Moderation Alert: ${latestOffense.actionTaken}`,
              `Club chat message blocked (${scan.category}).`
            ),
            ...acc.notifications,
          ].slice(0, 40),
        }));
        return false;
      }

      const msg: ClubChatMessage = {
        id: `cmsg_${now}`,
        authorName: activeAccount.profile.username,
        authorAvatar: activeAccount.profile.avatar,
        authorCountryCode: resolveCountryCode(
          activeAccount.profile.countryCode,
          activeAccount.profile.countryFlag,
          activeAccount.profile.countryName
        ),
        authorElo: activeAccount.profile.elo,
        authorUnrated: activeAccount.profile.placementMatchesPlayed < 3,
        authorTag: activeAccount.profile.equippedTag,
        authorUsernameColor: activeAccount.profile.usernameColor,
        authorUsernameFont: activeAccount.profile.usernameFont,
        text,
        createdAt: 'Just now',
        likes: 0,
        likedByUser: false,
      };

      setClubs((prev) =>
        prev.map((c) =>
          c.id === clubId
            ? { ...c, chatMessages: [...(c.chatMessages || []), msg] }
            : c
        )
      );
      return true;
    },
    [activeAccount, updateActiveAccount]
  );

  const handleLikeClubChat = useCallback((clubId: string, messageId: string) => {
    setClubs((prev) =>
      prev.map((c) =>
        c.id === clubId
          ? {
              ...c,
              chatMessages: (c.chatMessages || []).map((m) =>
                m.id === messageId
                  ? {
                      ...m,
                      likedByUser: !m.likedByUser,
                      likes: Math.max(0, m.likes + (m.likedByUser ? -1 : 1)),
                    }
                  : m
              ),
            }
          : c
      )
    );
  }, []);

  const handleJoinTournament = useCallback(
    (tournamentId: string) => {
      if (!activeAccount) return;
      setTournaments((prev) =>
        prev.map((t) =>
          t.id === tournamentId
            ? joinTournamentForUser(
                t,
                activeAccount.profile,
                userClub?.tag || null
              )
            : t
        )
      );
    },
    [activeAccount, userClub?.tag]
  );

  const handleCreateTournament = useCallback(
    (payload: {
      title: string;
      format: TournamentFormat;
      wordLength: WordLength;
      minElo: number;
      durationMinutes: number;
    }) => {
      if (!activeAccount) return;
      const created = createCustomTournament({
        ...payload,
        creator: activeAccount.profile,
        clubTag: userClub?.tag || null,
      });
      setTournaments((prev) => [created, ...prev]);
    },
    [activeAccount, userClub?.tag]
  );

  const handleStartTournamentMatch = useCallback((tournament: Tournament) => {
    setPlayLaunchIntent({
      mode: tournament.format === 'blitz' ? 'blitz' : 'ranked',
      tournamentId: tournament.id,
      tournamentTitle: tournament.title,
      wordLength: tournament.wordLength,
      nonce: Date.now(),
    });
    setActiveTab('play');
  }, []);

  const handleToggleSidebarCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const handleToggleFriend = useCallback(
    (target: PlayerModalTarget) => {
      const current = activeAccountRef.current;
      const alreadyExists = Boolean(
        current?.profile.friends.some(
          (f) => f.username.toLowerCase() === target.username.toLowerCase()
        )
      );

      if (current && target.id && target.id !== current.id) {
        if (alreadyExists) {
          void removeFriendshipInSupabase({
            userId: current.id,
            friendId: target.id,
          });
        } else {
          void addFriendshipInSupabase({
            userId: current.id,
            friendId: target.id,
          });
        }
      }

      updateActiveAccount((acc) => {
        const exists = acc.profile.friends.some(
          (f) => f.username.toLowerCase() === target.username.toLowerCase()
        );
        if (exists) {
          return {
            ...acc,
            profile: {
              ...acc.profile,
              friends: acc.profile.friends.filter(
                (f) =>
                  f.username.toLowerCase() !== target.username.toLowerCase()
              ),
            },
          };
        }
        const added: FriendRecord = {
          id: target.id,
          username: target.username,
          avatar: target.avatar,
          countryCode: target.countryCode,
          countryFlag: target.countryFlag,
          countryName: target.countryName,
          elo: target.elo,
          equippedTag: target.equippedTag,
          clubTag: target.clubTag,
          usernameColor: target.usernameColor,
          usernameFont: target.usernameFont,
          winRate: target.winRate,
          winStreak: target.winStreak,
          gamesPlayed: target.gamesPlayed,
          addedAt: new Date().toISOString(),
        };
        return {
          ...acc,
          profile: {
            ...acc.profile,
            friends: [added, ...acc.profile.friends],
          },
          notifications: [
            makeNotification(
              'friend',
              `Friend Added: ${target.username}`,
              `${target.username} (${target.elo} Elo) was added to your Friends list.`
            ),
            ...acc.notifications,
          ].slice(0, 40),
        };
      });
    },
    [updateActiveAccount]
  );

  const handleAddFriendByAccount = useCallback(
    async (
      target: StoredAccountData
    ): Promise<{ ok: boolean; error?: string }> => {
      const current = activeAccountRef.current;
      if (!current) return { ok: false, error: 'Log in to add friends.' };
      if (target.id === current.id) {
        return { ok: false, error: 'Cannot add yourself as a friend.' };
      }

      const { data, error } = await addFriendshipInSupabase({
        userId: current.id,
        friendId: target.id,
      });
      if (error) {
        return { ok: false, error };
      }

      const p = target.profile;
      const winRate =
        p.gamesPlayed > 0 ? Math.round((p.gamesWon / p.gamesPlayed) * 100) : 0;
      const clubTag = p.clubId
        ? clubs.find((c) => c.id === p.clubId)?.tag || null
        : null;

      updateActiveAccount((acc) => {
        if (acc.profile.friends.some((f) => f.id === target.id)) {
          return acc;
        }
        const added: FriendRecord = {
          id: target.id,
          username: p.username,
          avatar: p.avatar,
          countryCode: p.countryCode,
          countryFlag: p.countryFlag,
          countryName: p.countryName,
          elo: p.elo,
          equippedTag: p.equippedTag,
          clubTag,
          usernameColor: p.usernameColor,
          usernameFont: p.usernameFont,
          winRate,
          winStreak: p.currentStreak,
          gamesPlayed: p.gamesPlayed,
          addedAt: data?.created_at || new Date().toISOString(),
          friendshipId: data?.id,
          status: 'accepted',
        };
        return {
          ...acc,
          profile: {
            ...acc.profile,
            friends: [added, ...acc.profile.friends],
          },
          notifications: [
            makeNotification(
              'friend',
              `Friend Added: ${p.username}`,
              `${p.username} (${p.elo} Elo) was added to your Friends list.`
            ),
            ...acc.notifications,
          ].slice(0, 40),
        };
      });

      return { ok: true };
    },
    [clubs, updateActiveAccount]
  );

  const handleRemoveFriend = useCallback(
    async (friendId: string) => {
      const current = activeAccountRef.current;
      if (!current) return;
      const res = await removeFriendshipInSupabase({
        userId: current.id,
        friendId,
      });
      if (!res.ok && res.error) {
        setSocialError(res.error);
        return;
      }
      updateActiveAccount((acc) => ({
        ...acc,
        profile: {
          ...acc.profile,
          friends: acc.profile.friends.filter((f) => f.id !== friendId),
        },
      }));
    },
    [updateActiveAccount]
  );

  const handleStartDirectMessage = useCallback(
    async (friend: {
      id: string;
      username: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const current = activeAccountRef.current;
      if (!current) return { ok: false, error: 'Log in to send messages.' };

      const existing = findDirectMessageRoom(chatRooms, current.id, friend.id);
      if (existing) {
        setActiveChatRoomId(existing.id);
        return { ok: true };
      }

      const { data, error } = await createChatRoomInSupabase({
        name: '',
        isGroup: false,
        memberIds: [current.id, friend.id],
        createdBy: current.id,
      });

      if (error || !data) {
        return { ok: false, error: error || 'Unable to start direct message.' };
      }

      setChatRooms((prev) => [data, ...prev.filter((r) => r.id !== data.id)]);
      setActiveChatRoomId(data.id);
      return { ok: true };
    },
    [chatRooms]
  );

  const handleCreateGroupChat = useCallback(
    async (payload: {
      name: string;
      memberIds: string[];
    }): Promise<{ ok: boolean; error?: string }> => {
      const current = activeAccountRef.current;
      if (!current) return { ok: false, error: 'Log in to create a group chat.' };

      const { data, error } = await createChatRoomInSupabase({
        name: payload.name,
        isGroup: true,
        memberIds: [current.id, ...payload.memberIds],
        createdBy: current.id,
      });

      if (error || !data) {
        return { ok: false, error: error || 'Unable to create group chat.' };
      }

      setChatRooms((prev) => [data, ...prev.filter((r) => r.id !== data.id)]);
      setActiveChatRoomId(data.id);
      return { ok: true };
    },
    []
  );

  const handleSendChatMessage = useCallback(
    async (
      roomId: string,
      content: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const current = activeAccountRef.current;
      if (!current) return { ok: false, error: 'Log in to message.' };
      const now = Date.now();
      setNowMs(now);
      if (isUserBanned(current.moderation, now)) {
        return {
          ok: false,
          error: 'Messaging blocked: active community ban in effect.',
        };
      }

      const scan = scanContentForViolations(content);
      if (scan.flagged) {
        const { nextState, latestOffense } = applyModerationPenalty(
          current.moderation,
          scan,
          content,
          now
        );
        updateActiveAccount((acc) => ({
          ...acc,
          moderation: nextState,
          notifications: [
            makeNotification(
              'moderation',
              `Moderation Alert: ${latestOffense.actionTaken}`,
              `Direct message blocked (${scan.category}).`
            ),
            ...acc.notifications,
          ].slice(0, 40),
        }));
        return {
          ok: false,
          error: `Blocked (${scan.category}): ${latestOffense.actionTaken}.`,
        };
      }

      const { data, error } = await sendChatMessageInSupabase({
        roomId,
        senderId: current.id,
        senderUsername: current.profile.username,
        content,
      });

      if (error || !data) {
        return { ok: false, error: error || 'Unable to send message.' };
      }

      setChatMessagesByRoom((prev) => {
        const existing = prev[roomId] || [];
        if (existing.some((m) => m.id === data.id)) return prev;
        return {
          ...prev,
          [roomId]: [...existing, data],
        };
      });

      return { ok: true };
    },
    [updateActiveAccount]
  );

  const handleOpenDirectMessageFromTarget = useCallback(
    async (target: PlayerModalTarget) => {
      const res = await handleStartDirectMessage({
        id: target.id,
        username: target.username,
      });
      if (!res.ok && res.error) {
        setSocialError(res.error);
      }
      setActiveTab('social');
    },
    [handleStartDirectMessage]
  );

  const handleSaveCustomChallenge = useCallback(
    async (payload: {
      code: string;
      mode: 'standard' | 'custom';
      wordLength: WordLength;
      words: string[];
    }): Promise<{ ok: boolean; error?: string }> => {
      const current = activeAccountRef.current;
      if (!current) {
        return { ok: false, error: 'Log in to save custom challenges.' };
      }
      const { error } = await createCustomChallengeInSupabase({
        code: payload.code,
        creatorId: current.id,
        creatorUsername: current.profile.username,
        mode: payload.mode,
        wordLength: payload.wordLength,
        words: payload.words,
      });
      if (error) {
        return { ok: false, error };
      }
      return { ok: true };
    },
    []
  );

  const handleLookupCustomChallenge = useCallback(async (code: string) => {
    return fetchCustomChallengeByCode(code);
  }, []);

  const handleMarkAllNotificationsRead = useCallback(() => {
    updateActiveAccount((acc) => ({
      ...acc,
      notifications: acc.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [updateActiveAccount]);

  const handleClearNotifications = useCallback(() => {
    updateActiveAccount((acc) => ({
      ...acc,
      notifications: [],
    }));
  }, [updateActiveAccount]);

  const handleAttemptCreatePost = useCallback(
    async (payload: {
      caption: string;
      attachedMatch?: MatchRecord;
      mediaUrl?: string;
      mediaType?: 'image' | 'video';
    }): Promise<{ ok: boolean; message?: string }> => {
      if (!activeAccount) {
        return { ok: false, message: 'Log in to post to Community.' };
      }
      const now = Date.now();
      setNowMs(now);
      if (isUserBanned(activeAccount.moderation, now)) {
        return {
          ok: false,
          message: 'Posting blocked: active community ban in effect.',
        };
      }

      const scan = scanContentForViolations(payload.caption);
      if (scan.flagged) {
        const { nextState, latestOffense } = applyModerationPenalty(
          activeAccount.moderation,
          scan,
          payload.caption,
          now
        );
        updateActiveAccount((acc) => ({
          ...acc,
          moderation: nextState,
          notifications: [
            makeNotification(
              'moderation',
              `Moderation Alert: ${latestOffense.actionTaken}`,
              `Post blocked (${scan.category}). Review community rules on your Profile.`
            ),
            ...acc.notifications,
          ].slice(0, 40),
        }));
        return {
          ok: false,
          message: `Blocked (${scan.category}): ${latestOffense.actionTaken}.`,
        };
      }

      const attachedMatchPayload = payload.attachedMatch
        ? {
            mode: payload.attachedMatch.mode,
            guessesUsed: payload.attachedMatch.guesses.length,
            won: payload.attachedMatch.won,
            resigned: payload.attachedMatch.resigned,
            eloDelta: payload.attachedMatch.eloDelta,
            evaluations: payload.attachedMatch.evaluations,
            wordTier: payload.attachedMatch.wordTier,
            wordLength: payload.attachedMatch.wordLength,
            forcedMateBonus: payload.attachedMatch.forcedMateBonus,
            hintsUsed: payload.attachedMatch.hintsUsed,
          }
        : undefined;

      const { data: insertedRow, error } = await postCommunityMessageToSupabase({
        userId: activeAccount.id,
        username: activeAccount.profile.username,
        content: payload.caption || 'Shared a Werdull match.',
        metadata: {
          authorName: activeAccount.profile.username,
          authorClubTag: userClub?.tag || null,
          authorUsernameFont: activeAccount.profile.usernameFont || 'default',
          ...(attachedMatchPayload ? { attachedMatch: attachedMatchPayload } : {}),
          ...(payload.mediaUrl ? { mediaUrl: payload.mediaUrl } : {}),
          ...(payload.mediaType ? { mediaType: payload.mediaType } : {}),
        },
      });

      if (error) {
        return { ok: false, message: error };
      }

      const isUnrated = activeAccount.profile.placementMatchesPlayed < 3;
      const newPost: CommunityPost = {
        id: insertedRow?.id ? String(insertedRow.id) : `post_${now}`,
        authorName: activeAccount.profile.username,
        authorAvatar: activeAccount.profile.avatar,
        authorCountryCode: resolveCountryCode(
          activeAccount.profile.countryCode,
          activeAccount.profile.countryFlag,
          activeAccount.profile.countryName
        ),
        authorFlag: activeAccount.profile.countryFlag,
        authorElo: activeAccount.profile.elo,
        authorUnrated: isUnrated,
        authorTag: activeAccount.profile.equippedTag,
        authorClubTag: userClub?.tag || null,
        authorUsernameColor: activeAccount.profile.usernameColor,
        authorUsernameFont: activeAccount.profile.usernameFont,
        caption: payload.caption,
        createdAt: 'Just now',
        likes: 0,
        likedByUser: false,
        attachedMatch: attachedMatchPayload,
        mediaUrl: payload.mediaUrl,
        mediaType: payload.mediaType,
        comments: [],
      };

      setPosts((prev) => [newPost, ...prev.filter((p) => p.id !== newPost.id)]);
      return { ok: true };
    },
    [activeAccount, updateActiveAccount, userClub?.tag]
  );

  const handleAttemptAddComment = useCallback(
    async (
      postId: string,
      text: string
    ): Promise<{ ok: boolean; message?: string }> => {
      if (!activeAccount) {
        return { ok: false, message: 'Log in to comment.' };
      }
      const now = Date.now();
      setNowMs(now);
      if (isUserBanned(activeAccount.moderation, now)) {
        return {
          ok: false,
          message: 'Commenting blocked: active community ban in effect.',
        };
      }

      const scan = scanContentForViolations(text);
      if (scan.flagged) {
        const { nextState, latestOffense } = applyModerationPenalty(
          activeAccount.moderation,
          scan,
          text,
          now
        );
        updateActiveAccount((acc) => ({
          ...acc,
          moderation: nextState,
          notifications: [
            makeNotification(
              'moderation',
              `Moderation Alert: ${latestOffense.actionTaken}`,
              `Comment blocked (${scan.category}). Review community rules on your Profile.`
            ),
            ...acc.notifications,
          ].slice(0, 40),
        }));
        return {
          ok: false,
          message: `Blocked (${scan.category}): ${latestOffense.actionTaken}.`,
        };
      }

      const isUnrated = activeAccount.profile.placementMatchesPlayed < 3;
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                comments: [
                  ...post.comments,
                  {
                    id: `comment_${now}`,
                    authorName: activeAccount.profile.username,
                    authorAvatar: activeAccount.profile.avatar,
                    authorCountryCode: resolveCountryCode(
                      activeAccount.profile.countryCode,
                      activeAccount.profile.countryFlag,
                      activeAccount.profile.countryName
                    ),
                    authorFlag: activeAccount.profile.countryFlag,
                    authorElo: activeAccount.profile.elo,
                    authorUnrated: isUnrated,
                    authorTag: activeAccount.profile.equippedTag,
                    authorClubTag: userClub?.tag || null,
                    authorUsernameColor: activeAccount.profile.usernameColor,
                    authorUsernameFont: activeAccount.profile.usernameFont,
                    text,
                    createdAt: 'Just now',
                  },
                ],
              }
            : post
        )
      );

      return { ok: true };
    },
    [activeAccount, updateActiveAccount, userClub?.tag]
  );

  const handleToggleLike = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const nextLiked = !post.likedByUser;
        const nextLikes = Math.max(0, post.likes + (nextLiked ? 1 : -1));
        void updateCommunityMessageLikesInSupabase(postId, nextLikes);
        return {
          ...post,
          likedByUser: nextLiked,
          likes: nextLikes,
        };
      })
    );
  }, []);

  const handleLaunchPlayFromHome = useCallback(
    (mode: PlaySubMode, options?: { isDailyChallenge?: boolean }) => {
      setPlayLaunchIntent({
        mode,
        isDailyChallenge: options?.isDailyChallenge,
        nonce: Date.now(),
      });
      setActiveTab('play');
    },
    []
  );

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <WerdullLogo size={42} />
          <span className="text-xs font-mono text-[var(--text-secondary)]">
            Connecting to Werdull Arena...
          </span>
        </div>
      </div>
    );
  }

  // Show standalone Werdull Auth Portal when logged out
  if (!activeAccount) {
    return (
      <AuthPortal
        knownUsernames={existingAccountNames}
        onSignUp={handleSignUp}
        onLogIn={handleLogIn}
      />
    );
  }

  const profile = activeAccount.profile;
  const isUnrated = profile.placementMatchesPlayed < 3;

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col md:flex-row transition-colors">
      {/* Compact Mobile Top Brand Strip */}
      <header className="md:hidden flex items-center justify-between px-4 h-12 bg-[var(--bg-sidebar)] border-b border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="flex items-center gap-2"
        >
          <WerdullLogo size={26} />
          <span className="font-display font-bold text-base text-[var(--text-primary)]">
            Werdull
          </span>
          <ClubTagBadge tag={userClub?.tag} />
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowNotifications(true)}
            aria-label={`Notifications (${unreadNotificationsCount} unread)`}
            className="relative p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
                className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full text-[9px] font-mono font-bold flex items-center justify-center leading-none"
              >
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </button>

          <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[var(--text-secondary)]">
            <CountryFlag
              code={resolveCountryCode(
                profile.countryCode,
                profile.countryFlag,
                profile.countryName
              )}
              name={profile.countryName}
              size="sm"
            />
            <span>
              {isUnrated
                ? `Unrated (${profile.placementMatchesPlayed}/3)`
                : `${profile.elo} Elo`}
            </span>
          </div>
        </div>
      </header>

      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        profile={profile}
        userClub={userClub}
        moderation={activeAccount.moderation}
        unreadNotificationsCount={unreadNotificationsCount}
        onOpenNotifications={() => setShowNotifications(true)}
        onLogOut={handleLogOut}
        nowMs={nowMs}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        hasActiveGame={Boolean(
          activeAccount.activeGame &&
            !activeAccount.activeGame.completedMatch &&
            !activeAccount.activeGame.blitzSummary
        )}
      />

      <main className="flex-1 min-w-0 pb-24 md:pb-0">
        <div key={activeTab} className="animate-tab-enter">
          {activeTab === 'home' && (
            <HomeDashboard
              profile={profile}
              userClub={userClub}
              matches={activeAccount.matches}
              onLaunchPlay={handleLaunchPlayFromHome}
              onOpenPuzzles={() => setActiveTab('puzzles')}
              onOpenProfile={() => setActiveTab('profile')}
              onAnalyzeMatch={(match) => setAnalysisMatch(match)}
            />
          )}

          {activeTab === 'play' && (
            <PlayArena
              profile={profile}
              userClub={userClub}
              theme={activeAccount.theme}
              recentMatches={activeAccount.matches}
              activeGame={activeAccount.activeGame ?? null}
              onUpdateActiveGame={handleUpdateActiveGame}
              launchIntent={playLaunchIntent}
              onCompleteMatch={handleCompleteMatch}
              onCompleteBotMatch={handleCompleteBotMatch}
              onCompleteBlitzRun={handleCompleteBlitzRun}
              onToggleSound={handleToggleSound}
              onToggleHardModeDefault={handleToggleHardModeDefault}
              onChangePreferredLength={handleChangePreferredLength}
              onShareMatchToCommunity={(match) => {
                setPreselectedShareMatchId(match.id);
                setActiveTab('community');
              }}
              onAnalyzeMatchInLearn={(matchId) => {
                setFocusedLearnMatchId(matchId);
                setActiveTab('learn');
              }}
              onOpenFullAnalysis={(match) => setAnalysisMatch(match)}
              onSaveCustomChallenge={handleSaveCustomChallenge}
              onLookupChallengeCode={handleLookupCustomChallenge}
            />
          )}

          {activeTab === 'tournaments' && (
            <TournamentsView
              profile={profile}
              tournaments={tournaments}
              nowMs={nowMs}
              onGoToPlayRanked={() => {
                setPlayLaunchIntent({ mode: 'ranked', nonce: Date.now() });
                setActiveTab('play');
              }}
              onJoinTournament={handleJoinTournament}
              onStartTournamentMatch={handleStartTournamentMatch}
              onCreateTournament={handleCreateTournament}
            />
          )}

          {activeTab === 'puzzles' && (
            <PuzzlesView
              profile={profile}
              theme={activeAccount.theme}
              onCompletePuzzle={handleCompletePuzzle}
            />
          )}

          {activeTab === 'learn' && (
            <LearnCoach
              matches={activeAccount.matches}
              theme={activeAccount.theme}
              focusedMatchId={focusedLearnMatchId}
            />
          )}

          {activeTab === 'leaderboard' && (
            <LeaderboardView
              profile={profile}
              accounts={leaderboardAccounts}
              clubs={clubs}
              userClub={userClub}
              friendUsernames={friendUsernames}
              onSelectClubTab={() => setActiveTab('clubs')}
              onSelectPlayer={setSelectedPlayerModal}
            />
          )}

          {activeTab === 'clubs' && (
            <ClubsView
              clubs={clubs}
              accounts={leaderboardAccounts}
              profile={profile}
              userClub={userClub}
              moderation={activeAccount.moderation}
              nowMs={nowMs}
              onJoinClub={handleJoinClub}
              onLeaveClub={handleLeaveClub}
              onCreateClub={handleCreateClub}
              onPostAnnouncement={handlePostClubAnnouncement}
              onPostClubChat={handlePostClubChat}
              onLikeClubChat={handleLikeClubChat}
              onSelectPlayer={setSelectedPlayerModal}
            />
          )}

          {activeTab === 'community' && (
            <CommunityHub
              profile={profile}
              accounts={leaderboardAccounts}
              theme={activeAccount.theme}
              moderation={activeAccount.moderation}
              posts={posts}
              matches={activeAccount.matches}
              preselectedMatchId={preselectedShareMatchId}
              nowMs={nowMs}
              onClearPreselectedMatch={() => setPreselectedShareMatchId(null)}
              onAttemptCreatePost={handleAttemptCreatePost}
              onAttemptAddComment={handleAttemptAddComment}
              onToggleLike={handleToggleLike}
              onSelectPlayer={setSelectedPlayerModal}
            />
          )}

          {activeTab === 'social' && (
            <SocialHub
              currentUserId={activeAccount.id}
              profile={profile}
              accounts={leaderboardAccounts}
              clubs={clubs}
              friends={profile.friends}
              onlineUserIds={onlineUserIds}
              chatRooms={chatRooms}
              activeRoomId={activeChatRoomId}
              roomMessages={
                activeChatRoomId ? chatMessagesByRoom[activeChatRoomId] || [] : []
              }
              loadingMessages={loadingMessages}
              moderation={activeAccount.moderation}
              nowMs={nowMs}
              socialError={socialError}
              onClearSocialError={() => setSocialError(null)}
              onSelectRoom={(roomId) => setActiveChatRoomId(roomId)}
              onAddFriendByAccount={handleAddFriendByAccount}
              onRemoveFriend={handleRemoveFriend}
              onStartDirectMessage={handleStartDirectMessage}
              onCreateGroupChat={handleCreateGroupChat}
              onSendMessage={handleSendChatMessage}
              onSelectPlayer={setSelectedPlayerModal}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              profile={profile}
              userClub={userClub}
              moderation={activeAccount.moderation}
              matches={activeAccount.matches}
              existingAccountNames={existingAccountNames}
              nowMs={nowMs}
              onUpdateProfile={handleUpdateProfile}
              onEquipTag={handleEquipTag}
              onTogglePinAchievement={handleTogglePinnedAchievement}
              onAnalyzeMatch={(match) => setAnalysisMatch(match)}
              onSelectPlayer={setSelectedPlayerModal}
              onOpenSocial={() => setActiveTab('social')}
              onUpdateSecurity={handleUpdateSecurity}
              onChangePassword={handleChangePassword}
            />
          )}

          {activeTab === 'customize' && (
            <ThemeCustomizer
              theme={activeAccount.theme}
              profile={profile}
              onUpdateTheme={handleUpdateTheme}
              onUpdateAppearance={handleUpdateAppearance}
              onToggleSwapKeys={handleToggleSwapKeys}
            />
          )}
        </div>
      </main>

      {analysisMatch && (
        <GameAnalysisModal
          match={analysisMatch}
          theme={activeAccount.theme}
          onClose={() => setAnalysisMatch(null)}
        />
      )}

      {showNotifications && (
        <NotificationsModal
          notifications={activeAccount.notifications}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onClearAll={handleClearNotifications}
          onClose={() => setShowNotifications(false)}
        />
      )}

      {selectedPlayerModal && (
        <PlayerProfileModal
          target={selectedPlayerModal}
          currentUser={profile}
          isFriend={friendUsernames.has(
            selectedPlayerModal.username.toLowerCase()
          )}
          onToggleFriend={handleToggleFriend}
          onMessagePlayer={(t) => void handleOpenDirectMessageFromTarget(t)}
          onClose={() => setSelectedPlayerModal(null)}
        />
      )}
    </div>
  );
}
