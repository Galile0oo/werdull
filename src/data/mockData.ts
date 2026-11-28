import { ALL_COUNTRIES } from './countries';
import {
  CommunityPost,
  LeaderboardEntry,
  MatchRecord,
  ModerationState,
  NotificationItem,
  PlayerProfile,
  Tournament,
} from '../types/game';
import { evaluateGuess } from '../utils/wordleEngine';
import { resolveCountryCode } from '../utils/countryFlags';

export const DEFAULT_AVATAR = 'default:silhouette';

export const COUNTRY_OPTIONS = ALL_COUNTRIES;

export const USERNAME_COLOR_PALETTE = [
  { id: 'ink', name: 'Classic Ink', hex: '#F3F2EE' },
  { id: 'emerald', name: 'Forest Emerald', hex: '#81B64C' },
  { id: 'mint', name: 'Mint Surge', hex: '#34D399' },
  { id: 'sky', name: 'Sky Blue', hex: '#38BDF8' },
  { id: 'cobalt', name: 'Cobalt Ice', hex: '#60A5FA' },
  { id: 'cyan', name: 'Tactical Cyan', hex: '#2DD4BF' },
  { id: 'gold', name: 'Bright Gold', hex: '#FBBF24' },
  { id: 'amber', name: 'Warm Amber', hex: '#F59E0B' },
  { id: 'coral', name: 'Solar Coral', hex: '#FB923C' },
  { id: 'crimson', name: 'Crimson Red', hex: '#F43F5E' },
  { id: 'rose', name: 'Rose Quartz', hex: '#FB7185' },
  { id: 'lavender', name: 'Royal Lavender', hex: '#A78BFA' },
  { id: 'violet', name: 'Electric Violet', hex: '#C084FC' },
  { id: 'orchid', name: 'Neon Orchid', hex: '#E879F9' },
  { id: 'lime', name: 'Volt Lime', hex: '#A3E635' },
  { id: 'silver', name: 'Slate Silver', hex: '#94A3B8' },
];

export const PROFILE_BANNERS = [
  {
    id: 'obsidian-grid',
    name: 'Slate',
    gradient: 'linear-gradient(135deg, #21201D 0%, #161512 60%, #2B3325 100%)',
  },
  {
    id: 'emerald-arena',
    name: 'Emerald',
    gradient: 'linear-gradient(135deg, #173524 0%, #1E2822 55%, #161512 100%)',
  },
  {
    id: 'royal-violet',
    name: 'Violet',
    gradient: 'linear-gradient(135deg, #2E1947 0%, #1E182B 55%, #161512 100%)',
  },
  {
    id: 'crimson-master',
    name: 'Crimson',
    gradient: 'linear-gradient(135deg, #451520 0%, #26181C 55%, #161512 100%)',
  },
  {
    id: 'nordic-ice',
    name: 'Blue',
    gradient: 'linear-gradient(135deg, #123347 0%, #18232E 55%, #161512 100%)',
  },
  {
    id: 'amber-gold',
    name: 'Indigo',
    gradient: 'linear-gradient(135deg, #1A1F4A 0%, #161A2E 55%, #11131D 100%)',
  },
  {
    id: 'midnight-ocean',
    name: 'Amber',
    gradient: 'linear-gradient(135deg, #4A2C10 0%, #281B12 55%, #161310 100%)',
  },
  {
    id: 'sunset-ember',
    name: 'Forest',
    gradient: 'linear-gradient(135deg, #132C1E 0%, #16211A 55%, #101512 100%)',
  },
  {
    id: 'cyber-teal',
    name: 'Rose',
    gradient: 'linear-gradient(135deg, #471D34 0%, #271622 55%, #161216 100%)',
  },
  {
    id: 'monolith-graphite',
    name: 'Charcoal',
    gradient: 'linear-gradient(135deg, #2E3238 0%, #1D2024 55%, #121417 100%)',
  },
];

export const INITIAL_PLAYER_PROFILE: PlayerProfile = {
  username: 'WerdullPlayer',
  usernameColor: '#ffffff',
  usernameFont: 'default',
  avatar: DEFAULT_AVATAR,
  bannerId: 'obsidian-grid',
  countryCode: 'US',
  countryFlag: '🇺🇸',
  countryName: 'United States',
  clubId: null,
  elo: 1200,
  peakElo: 1200,
  blitzElo: 1000,
  blitzBestScore: 0,
  blitzGamesPlayed: 0,
  puzzleRating: 1200,
  puzzlesSolved: 0,
  puzzleCurrentStreak: 0,
  puzzleBestStreak: 0,
  placementMatchesPlayed: 0,
  placementResults: [],
  gamesPlayed: 0,
  gamesWon: 0,
  draws: 0,
  rankedWins: 0,
  hardModeRankedWins: 0,
  heptadRankedWins: 0,
  currentStreak: 0,
  bestStreak: 0,
  currentRankedStreak: 0,
  bestRankedStreak: 0,
  unlockedAchievements: [],
  equippedTag: null,
  guessDistribution: {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  },
  hardModeDefault: false,
  soundEnabled: true,
  swapEnterBackspace: false,
  preferredWordLength: 'random',
  eloHistory: [],
  friends: [],
  dailyChallengeCompletedDate: null,
  dailyChallengeWon: false,
  dailyChallengeGuesses: 0,
  bio: '',
  pinnedAchievements: [],
  tournamentTrophies: [],
};

export const INITIAL_MODERATION_STATE: ModerationState = {
  offenseCount: 0,
  warningsCount: 0,
  banUntilMs: null,
  banLabel: null,
  offenseLog: [],
};

export const INITIAL_MATCH_HISTORY: MatchRecord[] = [
  {
    id: 'seed_match_2',
    mode: 'normal',
    secretWord: 'TRAIN',
    wordLength: 5,
    wordTier: 'easy',
    wordRating: 790,
    guesses: ['CRANE', 'TRAIL', 'TRAIN'],
    evaluations: [
      evaluateGuess('CRANE', 'TRAIN'),
      evaluateGuess('TRAIL', 'TRAIN'),
      evaluateGuess('TRAIN', 'TRAIN'),
    ],
    won: true,
    forcedMateBonus: true,
    hardMode: false,
    eloBefore: 1000,
    eloAfter: 1000,
    eloDelta: 0,
    isPlacement: false,
    playedAt: '2026-11-26T09:15:00Z',
  },
  {
    id: 'seed_match_1',
    mode: 'normal',
    secretWord: 'STONE',
    wordLength: 5,
    wordTier: 'easy',
    wordRating: 790,
    guesses: ['FUZZY', 'FUDGE', 'SHORE', 'STONE'],
    evaluations: [
      evaluateGuess('FUZZY', 'STONE'),
      evaluateGuess('FUDGE', 'STONE'),
      evaluateGuess('SHORE', 'STONE'),
      evaluateGuess('STONE', 'STONE'),
    ],
    won: true,
    hardMode: false,
    eloBefore: 1000,
    eloAfter: 1000,
    eloDelta: 0,
    isPlacement: false,
    playedAt: '2026-11-25T18:40:00Z',
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif_welcome',
    category: 'system',
    title: 'Welcome to Werdull',
    message:
      'Complete 3 Ranked placement games to reveal your starting Elo and climb the global ladder.',
    createdAt: 'Just now',
    read: false,
  },
  {
    id: 'notif_daily',
    category: 'system',
    title: 'Daily Rated Challenge Live',
    message:
      'Today’s Daily Rated word is open on your Home dashboard. Solve it to earn Ranked Elo.',
    createdAt: 'Today',
    read: false,
  },
];

export const SEED_LEADERBOARD: LeaderboardEntry[] = [];

export const INITIAL_COMMUNITY_POSTS: CommunityPost[] = [];

export const SEED_TOURNAMENTS: Tournament[] = [];

