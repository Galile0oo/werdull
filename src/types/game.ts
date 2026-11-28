export type NavTab =
  | 'home'
  | 'play'
  | 'tournaments'
  | 'puzzles'
  | 'learn'
  | 'leaderboard'
  | 'clubs'
  | 'community'
  | 'social'
  | 'profile'
  | 'customize';

export type GameMode = 'ranked' | 'normal' | 'blitz' | 'bot';

export type PlaySubMode = 'ranked' | 'normal' | 'bot' | 'blitz';

export type GameFormatChoice = 'standard' | 'blitz' | 'daily' | 'bot' | 'challenge';

export type WordLength = 5 | 6 | 7;

export type LengthPreference = 5 | 6 | 7 | 'random' | 'dynamic';

export type TileStatus = 'correct' | 'present' | 'absent' | 'empty' | 'tbd';

export type UsernameFontId =
  | 'default'
  | 'playfair'
  | 'jetbrains'
  | 'cinzel'
  | 'orbitron'
  | 'space'
  | 'fredoka'
  | 'bebas';

export type DifficultyTier = 'easy' | 'medium' | 'hard' | 'grandmaster';

export type LeagueTier =
  | 'Unrated'
  | 'Bronze'
  | 'Silver'
  | 'Gold'
  | 'Platinum'
  | 'Diamond'
  | 'Master'
  | 'Grandmaster';

export type AchievementId =
  | 'CM'
  | 'FM'
  | 'IM'
  | 'GM'
  | 'SGM'
  | 'TOP_100'
  | 'TOP_500'
  | 'CLUB_500'
  | 'WINS_1000'
  | 'SNIPER'
  | 'HEPTAD'
  | 'BLITZ_DEMON'
  | 'UNSTOPPABLE'
  | 'PURIST';

export interface AchievementDefinition {
  id: AchievementId;
  category: 'rating' | 'milestone';
  tag: string;
  name: string;
  description: string;
  colorBg: string;
  colorText: string;
  targetProgress: number;
}

export type ClubEmblemId =
  | 'crown'
  | 'shield'
  | 'sword'
  | 'flame'
  | 'owl'
  | 'bolt'
  | 'diamond'
  | 'compass';

export interface ClubAnnouncement {
  id: string;
  authorName: string;
  authorTag?: AchievementId | null;
  title: string;
  body: string;
  createdAt: string;
}

export interface ClubChatMessage {
  id: string;
  authorName: string;
  authorAvatar: string;
  authorCountryCode?: string;
  authorElo: number;
  authorUnrated?: boolean;
  authorTag?: AchievementId | null;
  authorUsernameColor?: string;
  authorUsernameFont?: UsernameFontId;
  text: string;
  createdAt: string;
  likes: number;
  likedByUser?: boolean;
}

export interface Club {
  id: string;
  name: string;
  tag: string;
  emblemId: ClubEmblemId;
  colorHex: string;
  description: string;
  seedMemberCount: number;
  seedCombinedElo: number;
  isUserCreated?: boolean;
  announcements?: ClubAnnouncement[];
  chatMessages?: ClubChatMessage[];
}

export interface TacticalPuzzle {
  id: string;
  title: string;
  rating: number;
  wordLength: WordLength;
  secretWord: string;
  givenGuesses: string[];
  givenEvals: TileStatus[][];
  bestMove: string;
  acceptedMoves: string[];
  hint: string;
  explanation: string;
}

export type ThemePresetId =
  | 'classic-wordle-ui'
  | 'chess-pro'
  | 'minimalist-zen'
  | 'crisp-daylight';

export type TilePresetId =
  | 'classic-wordle'
  | 'colorblind'
  | 'cyberpunk'
  | 'custom';

export interface ThemeSettings {
  uiTheme: ThemePresetId;
  tilePreset: TilePresetId;
  correctHex: string;
  presentHex: string;
  absentHex: string;
  accentHex: string;
}

export type MoveRating =
  | 'Book'
  | 'Brilliant'
  | 'Great'
  | 'Best'
  | 'Good'
  | 'Inaccuracy'
  | 'Mistake'
  | 'Blunder';

export interface MoveReviewItem {
  row: number;
  guess: string;
  rating: MoveRating;
  accuracy: number;
  note: string;
  candidatesBefore: number;
  candidatesAfter: number;
  eliminationPct: number;
  remainingSample: string[];
  bestAlternative?: string;
  bestAlternativeElimPct?: number;
}

export interface MatchReviewSummary {
  overallAccuracy: number;
  moves: MoveReviewItem[];
  initialCandidateCount: number;
  forcedMateAchieved: boolean;
}

export interface WordEntry {
  word: string;
  tier: DifficultyTier;
  rating: number;
  hint: string;
}

export interface MatchRecord {
  id: string;
  mode: GameMode;
  secretWord: string;
  wordLength?: WordLength;
  maxGuesses?: number;
  wordTier: DifficultyTier;
  wordRating: number;
  guesses: string[];
  evaluations: TileStatus[][];
  won: boolean;
  resigned?: boolean;
  timedOut?: boolean;
  tabSwitchCount?: number;
  durationMs?: number;
  forcedMateBonus?: boolean;
  hintsUsed?: number;
  tournamentId?: string;
  hardMode: boolean;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  isPlacement: boolean;
  placementStep?: number;
  botName?: string;
  botElo?: number;
  botWon?: boolean;
  botGuessesCount?: number;
  blitzScore?: number;
  isDailyChallenge?: boolean;
  dailyDate?: string;
  challengeCode?: string;
  playedAt: string;
}

export interface FriendRecord {
  id: string;
  username: string;
  avatar: string;
  countryCode?: string;
  countryFlag: string;
  countryName: string;
  elo: number;
  equippedTag?: AchievementId | null;
  clubTag?: string | null;
  usernameColor?: string;
  usernameFont?: UsernameFontId;
  winRate: number;
  winStreak: number;
  gamesPlayed: number;
  addedAt: string;
  friendshipId?: string;
  status?: 'accepted' | 'pending';
  isOnline?: boolean;
}

export interface ChatRoom {
  id: string;
  name: string;
  isGroup: boolean;
  memberIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  senderUsername: string;
  content: string;
  createdAt: string;
}

export interface CustomChallengeRecord {
  id?: string;
  code: string;
  creatorId: string;
  creatorUsername: string;
  mode: 'standard' | 'custom';
  wordLength: WordLength;
  words: string[];
  createdAt?: string;
}

export type NotificationCategory =
  | 'achievement'
  | 'friend'
  | 'club'
  | 'moderation'
  | 'system';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface PlayerModalTarget {
  id: string;
  username: string;
  avatar: string;
  countryCode?: string;
  countryFlag: string;
  countryName: string;
  elo: number;
  isUnrated?: boolean;
  equippedTag?: AchievementId | null;
  clubTag?: string | null;
  usernameColor?: string;
  usernameFont?: UsernameFontId;
  winRate: number;
  winStreak: number;
  gamesPlayed: number;
  isCurrentUser?: boolean;
}

export interface BotPersonality {
  id: string;
  name: string;
  elo: number;
  title: string;
  avatar: string;
  description: string;
  minDelayMs: number;
  maxDelayMs: number;
  skillLevel: 1 | 2 | 3 | 4 | 5;
  openers: string[];
  chatLines: {
    start: string;
    progress: string;
    behind: string;
    ahead: string;
    win: string;
    lose: string;
  };
}

export interface OffenseRecord {
  id: string;
  offenseNumber: number;
  category: string;
  excerpt: string;
  actionTaken: string;
  issuedAt: number;
  banUntilMs: number | null;
}

export interface ModerationState {
  offenseCount: number;
  warningsCount: number;
  banUntilMs: number | null;
  banLabel: string | null;
  offenseLog: OffenseRecord[];
}

export interface EloHistoryPoint {
  label: string;
  elo: number;
}

export interface TournamentTrophy {
  tournamentId: string;
  title: string;
  placement: number;
  points: number;
  date: string;
}

export interface PlayerProfile {
  username: string;
  usernameColor?: string;
  usernameFont?: UsernameFontId;
  avatar: string;
  bannerId: string;
  countryCode: string;
  countryFlag: string;
  countryName: string;
  clubId: string | null;
  elo: number;
  peakElo: number;
  blitzElo: number;
  blitzBestScore: number;
  blitzGamesPlayed: number;
  puzzleRating: number;
  puzzlesSolved: number;
  puzzleCurrentStreak: number;
  puzzleBestStreak: number;
  placementMatchesPlayed: number;
  placementResults: boolean[];
  gamesPlayed: number;
  gamesWon: number;
  draws: number;
  rankedWins: number;
  hardModeRankedWins: number;
  heptadRankedWins: number;
  currentStreak: number;
  bestStreak: number;
  bestRankedStreak: number;
  currentRankedStreak: number;
  unlockedAchievements: AchievementId[];
  equippedTag: AchievementId | null;
  guessDistribution: Record<1 | 2 | 3 | 4 | 5 | 6, number> & { 7?: number };
  hardModeDefault: boolean;
  soundEnabled: boolean;
  swapEnterBackspace?: boolean;
  preferredWordLength: LengthPreference;
  eloHistory: EloHistoryPoint[];
  friends: FriendRecord[];
  dailyChallengeCompletedDate?: string | null;
  dailyChallengeWon?: boolean;
  dailyChallengeGuesses?: number;
  bio?: string;
  pinnedAchievements?: AchievementId[];
  // Optional Account Security fields
  email?: string;
  emailVerified?: boolean;
  twoFactorEnabled?: boolean;
  twoFactorSecret?: string;
  backupCodes?: string[];
  tournamentTrophies?: TournamentTrophy[];
}

export interface CommentItem {
  id: string;
  authorName: string;
  authorAvatar: string;
  authorCountryCode?: string;
  authorFlag: string;
  authorElo: number;
  authorUnrated?: boolean;
  authorTag?: AchievementId | null;
  authorClubTag?: string | null;
  authorUsernameColor?: string;
  authorUsernameFont?: UsernameFontId;
  text: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  authorName: string;
  authorAvatar: string;
  authorCountryCode?: string;
  authorFlag: string;
  authorElo: number;
  authorUnrated?: boolean;
  authorTag?: AchievementId | null;
  authorClubTag?: string | null;
  authorUsernameColor?: string;
  authorUsernameFont?: UsernameFontId;
  caption: string;
  createdAt: string;
  likes: number;
  likedByUser: boolean;
  attachedMatch?: {
    mode: GameMode;
    guessesUsed: number;
    won: boolean;
    resigned?: boolean;
    eloDelta: number;
    evaluations: TileStatus[][];
    wordTier: DifficultyTier;
    wordLength?: WordLength;
    forcedMateBonus?: boolean;
    hintsUsed?: number;
  };
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  comments: CommentItem[];
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  avatar: string;
  countryCode?: string;
  countryFlag: string;
  countryName: string;
  elo: number;
  isUnrated?: boolean;
  equippedTag?: AchievementId | null;
  clubTag?: string | null;
  usernameColor?: string;
  usernameFont?: UsernameFontId;
  winRate: number;
  winStreak: number;
  gamesPlayed: number;
  isCurrentUser?: boolean;
}

export interface OpenerEvaluation {
  word: string;
  score: number;
  grade: 'Optimal' | 'Solid' | 'Fair' | 'Weak';
  uniqueLetters: number;
  vowelCount: number;
  commonConsonants: number;
  hasDuplicates: boolean;
  rareLetters: string[];
  summary: string;
  suggestions: string[];
}

export interface OpenerWinRateStat {
  word: string;
  games: number;
  wins: number;
  winRate: number;
  avgGuesses: number;
  netElo: number;
}

export interface MatchCoachInsight {
  matchId: string;
  opener: string;
  openerEval: OpenerEvaluation;
  grayLetterReuses: { row: number; letters: string[] }[];
  missedYellows: { row: number; letters: string[] }[];
  repeatedLettersInEarlyGuess: boolean;
  tips: string[];
}

export interface HabitDiagnostics {
  totalAnalyzed: number;
  averageGuessesOnWins: number;
  weakOpenersUsed: { word: string; count: number; score: number }[];
  strongOpenersUsed: { word: string; count: number; score: number }[];
  totalGrayReuses: number;
  totalMissedYellows: number;
  headlineFinding: string;
  actionPlan: string[];
  recommendedOpeners: { word: string; reason: string; score: number }[];
}

export type TournamentFormat = 'standard' | 'blitz';

export interface TournamentParticipant {
  id: string;
  username: string;
  countryCode: string;
  elo: number;
  equippedTag?: AchievementId | null;
  clubTag?: string | null;
  usernameColor?: string;
  usernameFont?: UsernameFontId;
  points: number;
  wins: number;
  gamesPlayed: number;
  streak: number;
  isCurrentUser?: boolean;
}

export interface Tournament {
  id: string;
  title: string;
  format: TournamentFormat;
  wordLength: WordLength;
  minElo: number;
  durationMinutes: number;
  endsAtMs: number;
  createdBy: string;
  status: 'active' | 'upcoming' | 'finished';
  participants: TournamentParticipant[];
}

export interface ActiveGameSession {
  gameId: string;
  format: 'standard' | 'blitz' | 'daily' | 'tournament' | 'challenge';
  rated: boolean;
  wordLength: WordLength;
  maxGuesses?: number;
  lengthPref: LengthPreference;
  hardMode: boolean;
  challengeCode?: string;
  challengeMode?: 'standard' | 'custom';
  challengeCreator?: string;
  challengeTokens?: {
    cipherHex: string;
    salt: string;
  }[];
  challengeRoundIndex?: number;
  challengeTotalRounds?: number;
  challengeRoundResults?: {
    word: string;
    won: boolean;
    resigned?: boolean;
    guessesUsed: number;
    guesses: string[];
    evaluations: TileStatus[][];
    durationMs?: number;
  }[];
  targetToken: {
    cipherHex: string;
    salt: string;
  };
  targetTier: DifficultyTier;
  targetRating: number;
  targetHint: string;
  guesses: string[];
  evaluations: TileStatus[][];
  currentGuess: string;
  hintsUsed: number;
  hintMessages: string[];
  revealedPositions: number[];
  tabSwitchCount: number;
  showFairPlayBanner: boolean;
  startedAtMs: number;
  rankedSecondsLeft: number;
  blitzActive: boolean;
  blitzSecondsLeft: number;
  blitzLives: number;
  blitzScore: number;
  blitzLog: { word: string; won: boolean; guessesUsed: number }[];
  tournamentId?: string;
  tournamentTitle?: string;
  completedMatch: MatchRecord | null;
  blitzSummary: {
    score: number;
    eloBefore: number;
    eloAfter: number;
    eloDelta: number;
    isNewBest: boolean;
    wordsLog: { word: string; won: boolean; guessesUsed: number }[];
  } | null;
}
