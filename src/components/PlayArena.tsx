import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  CalendarCheck,
  Check,
  Clock,
  Copy,
  Cpu,
  Delete,
  Flag,
  Flame,
  Gamepad2,
  Heart,
  HelpCircle,
  Lightbulb,
  Lock,
  Play,
  Plus,
  RotateCcw,
  Share2,
  ShieldAlert,
  Sparkles,
  Swords,
  Trash2,
  TrendingDown,
  TrendingUp,
  Unlock,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { getAnswerPoolByLength } from '../data/words';
import {
  ActiveGameSession,
  Club,
  CustomChallengeRecord,
  GameMode,
  LengthPreference,
  MatchRecord,
  PlaySubMode,
  PlayerProfile,
  ThemeSettings,
  TileStatus,
  WordEntry,
  WordLength,
} from '../types/game';
import { getTodayDateKey } from '../utils/auth';
import { getUsernameStyle } from '../utils/usernameFonts';
import {
  decodeChallengeCode,
  formatChallengeComparisonText,
  formatDurationClock,
  generateChallengeCode,
  generateCustomChallengeCode,
  validateCustomWordList,
} from '../utils/challengeCodes';
import { evaluateMatchAccuracy } from '../utils/coachEngine';
import { MAX_CASUAL_HINTS, generateProgressiveHint } from '../utils/hints';
import {
  createSessionSalt,
  decodeSecretWord,
  encodeSecretWord,
} from '../utils/obfuscation';
import {
  playErrorSound,
  playFlipSound,
  playKeySound,
  playResignSound,
  playSubmitSound,
  playTimerTickSound,
  playWinSound,
} from '../utils/sound';
import { getContrastTextHex } from '../utils/themes';
import {
  evaluateGuess,
  formatShareText,
  getKeyboardStates,
  getLeagueTier,
  getMaxGuessesForLength,
  isValidGuessWord,
  pickRandomWordLength,
  selectWordForPlayer,
  validateHardMode,
} from '../utils/wordleEngine';
import { AnimatedNumber } from './AnimatedNumber';
import { CountryFlag } from './CountryFlag';
import { MoveBadge, getMoveRatingMeta } from './MoveBadge';
import { PlayBots } from './PlayBots';
import { ClubTagBadge, PlayerTag } from './PlayerTag';
import { RankEmblem } from './RankEmblem';

export interface BlitzWordResult {
  word: string;
  won: boolean;
  guessesUsed: number;
}

export interface BlitzSummary {
  score: number;
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
  isNewBest: boolean;
  wordsLog: BlitzWordResult[];
}

export interface PlayLaunchIntent {
  mode: PlaySubMode;
  isDailyChallenge?: boolean;
  tournamentId?: string;
  tournamentTitle?: string;
  wordLength?: WordLength;
  nonce: number;
}

interface PlayArenaProps {
  profile: PlayerProfile;
  userClub: Club | null;
  theme: ThemeSettings;
  recentMatches: MatchRecord[];
  activeGame: ActiveGameSession | null;
  onUpdateActiveGame: (
    updater:
      | ActiveGameSession
      | null
      | ((prev: ActiveGameSession | null) => ActiveGameSession | null)
  ) => void;
  launchIntent?: PlayLaunchIntent | null;
  onCompleteMatch: (result: {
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
  }) => MatchRecord;
  onCompleteBotMatch: (record: Omit<MatchRecord, 'id' | 'playedAt'>) => MatchRecord;
  onCompleteBlitzRun: (payload: {
    score: number;
    wordsLog: BlitzWordResult[];
    rated?: boolean;
    tournamentId?: string;
  }) => BlitzSummary;
  onToggleSound: () => void;
  onToggleHardModeDefault: () => void;
  onChangePreferredLength: (pref: LengthPreference) => void;
  onShareMatchToCommunity: (match: MatchRecord) => void;
  onAnalyzeMatchInLearn: (matchId: string) => void;
  onOpenFullAnalysis: (match: MatchRecord) => void;
  onSaveCustomChallenge?: (payload: {
    code: string;
    mode: 'standard' | 'custom';
    wordLength: WordLength;
    words: string[];
  }) => Promise<{ ok: boolean; error?: string }>;
  onLookupChallengeCode?: (code: string) => Promise<{
    data: CustomChallengeRecord | null;
    error: string | null;
  }>;
}

const STANDARD_KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACKSPACE'],
];

const SWAPPED_KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['BACKSPACE', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'ENTER'],
];

const PLACEMENT_LABELS = ['Easy', 'Medium', 'Hard'];
export const RANKED_SHOT_CLOCK_SECONDS = 120;
export const BLITZ_DURATION_SECONDS = 180;
export const BLITZ_MAX_LIVES = 3;

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getDailyChallengeWord(dateKey: string): WordEntry {
  const pool = getAnswerPoolByLength(5);
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = (hash >>> 0) % pool.length;
  return pool[idx] || pool[0];
}

export function buildNewActiveGameSession(params: {
  format: ActiveGameSession['format'];
  rated: boolean;
  lengthPref: LengthPreference;
  hardMode: boolean;
  profile: PlayerProfile;
  recentWords: string[];
  tournamentId?: string;
  tournamentTitle?: string;
  overrideWord?: WordEntry;
  challengeCode?: string;
  challengeMode?: 'standard' | 'custom';
  challengeCreator?: string;
  challengeWords?: string[];
}): ActiveGameSession {
  const {
    format,
    rated,
    lengthPref,
    hardMode,
    profile,
    recentWords,
    tournamentId,
    tournamentTitle,
    overrideWord,
    challengeCode,
    challengeMode,
    challengeCreator,
    challengeWords,
  } = params;

  const isDaily = format === 'daily';
  const isBlitz = format === 'blitz';
  const isChallenge = format === 'challenge';

  const effectiveLengthPref: LengthPreference = isDaily
    ? 5
    : isBlitz
    ? 'random'
    : isChallenge
    ? lengthPref
    : format === 'standard' && rated
    ? 'random'
    : lengthPref;

  const cleanedChallengeWords =
    challengeWords && challengeWords.length > 0
      ? challengeWords.map((w) => w.trim().toUpperCase()).filter(Boolean)
      : undefined;

  const firstChallengeLen: WordLength =
    cleanedChallengeWords &&
    (cleanedChallengeWords[0].length === 6 ||
      cleanedChallengeWords[0].length === 7)
      ? cleanedChallengeWords[0].length
      : lengthPref === 6 || lengthPref === 7
      ? lengthPref
      : 5;

  const firstChallengeWordEntry: WordEntry | undefined = cleanedChallengeWords
    ? getAnswerPoolByLength(firstChallengeLen).find(
        (w) => w.word === cleanedChallengeWords[0]
      ) || {
        word: cleanedChallengeWords[0],
        tier: 'medium',
        rating: 1300,
        hint: 'Custom Friend Challenge word',
      }
    : undefined;

  const entry = overrideWord
    ? overrideWord
    : firstChallengeWordEntry
    ? firstChallengeWordEntry
    : isDaily
    ? getDailyChallengeWord(getTodayDateKey())
    : selectWordForPlayer({
        mode: rated && !isBlitz ? 'ranked' : 'normal',
        playerElo: profile.elo,
        placementMatchesPlayed: profile.placementMatchesPlayed,
        wordLength: effectiveLengthPref,
        recentWords,
      });

  const challengeTokens = cleanedChallengeWords
    ? cleanedChallengeWords.map((w) => encodeSecretWord(w, createSessionSalt()))
    : undefined;
  const token = challengeTokens
    ? challengeTokens[0]
    : encodeSecretWord(entry.word, createSessionSalt());
  const len: WordLength =
    entry.word.length === 6 || entry.word.length === 7 ? entry.word.length : 5;
  const maxGuesses = getMaxGuessesForLength(len);

  return {
    gameId: `game_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    format,
    rated: isDaily ? true : isChallenge ? false : rated,
    wordLength: len,
    maxGuesses,
    lengthPref: isDaily
      ? 5
      : isBlitz
      ? 'random'
      : isChallenge
      ? len
      : effectiveLengthPref,
    hardMode: isBlitz ? false : hardMode,
    challengeCode: isChallenge ? challengeCode : undefined,
    challengeMode: isChallenge ? challengeMode || 'standard' : undefined,
    challengeCreator: isChallenge ? challengeCreator : undefined,
    challengeTokens: isChallenge ? challengeTokens : undefined,
    challengeRoundIndex: isChallenge && challengeTokens ? 0 : undefined,
    challengeTotalRounds: isChallenge && challengeTokens ? challengeTokens.length : undefined,
    challengeRoundResults: isChallenge && challengeTokens ? [] : undefined,
    targetToken: token,
    targetTier: entry.tier,
    targetRating: entry.rating,
    targetHint: entry.hint,
    guesses: [],
    evaluations: [],
    currentGuess: '',
    hintsUsed: 0,
    hintMessages: [],
    revealedPositions: [],
    tabSwitchCount: 0,
    showFairPlayBanner: false,
    startedAtMs: Date.now(),
    rankedSecondsLeft: RANKED_SHOT_CLOCK_SECONDS,
    blitzActive: false,
    blitzSecondsLeft: BLITZ_DURATION_SECONDS,
    blitzLives: BLITZ_MAX_LIVES,
    blitzScore: 0,
    blitzLog: [],
    tournamentId,
    tournamentTitle,
    completedMatch: null,
    blitzSummary: null,
  };
}

export function PlayArena({
  profile,
  userClub,
  theme,
  recentMatches,
  activeGame,
  onUpdateActiveGame,
  launchIntent,
  onCompleteMatch,
  onCompleteBotMatch,
  onCompleteBlitzRun,
  onToggleSound,
  onToggleHardModeDefault,
  onChangePreferredLength,
  onShareMatchToCommunity,
  onAnalyzeMatchInLearn,
  onOpenFullAnalysis,
  onSaveCustomChallenge,
  onLookupChallengeCode,
}: PlayArenaProps) {
  // Clean 4-Mode Card Setup state (shown when activeGame === null)
  const [selectedMode, setSelectedMode] = useState<'ranked' | 'blitz' | 'casual' | 'daily'>('ranked');
  const [casualLengthPref, setCasualLengthPref] = useState<'random' | WordLength>(() =>
    profile.preferredWordLength === 5 ||
    profile.preferredWordLength === 6 ||
    profile.preferredWordLength === 7
      ? profile.preferredWordLength
      : 'random'
  );
  const [setupHardMode, setSetupHardMode] = useState<boolean>(profile.hardModeDefault);
  const [showBotLobby, setShowBotLobby] = useState<boolean>(false);

  // Friend Challenge Seed Setup (Standard vs Custom Word List) & Lookup state
  const [showSeedCreator, setShowSeedCreator] = useState(false);
  const [challengeSetupMode, setChallengeSetupMode] = useState<'standard' | 'custom'>('standard');
  const [challengeLength, setChallengeLength] = useState<WordLength>(5);
  const [generatedChallenge, setGeneratedChallenge] = useState(() =>
    generateChallengeCode(5)
  );
  const [customWordsDraft, setCustomWordsDraft] = useState<string[]>(['']);
  const [customSaveBusy, setCustomSaveBusy] = useState(false);
  const [customSaveError, setCustomSaveError] = useState<string | null>(null);
  const [generatedCustomMeta, setGeneratedCustomMeta] = useState<{
    code: string;
    wordLength: WordLength;
    wordCount: number;
    words: string[];
  } | null>(null);
  const [copiedChallengeCode, setCopiedChallengeCode] = useState(false);

  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [remoteChallengeLookup, setRemoteChallengeLookup] = useState<{
    code: string;
    loading: boolean;
    data: CustomChallengeRecord | null;
    error: string | null;
  }>({ code: '', loading: false, data: null, error: null });

  const [friendCompName, setFriendCompName] = useState('');
  const [friendCompGuesses, setFriendCompGuesses] = useState('');
  const [friendCompTime, setFriendCompTime] = useState('');
  const [friendCompAccuracy, setFriendCompAccuracy] = useState('');
  const [copiedChallengeSummary, setCopiedChallengeSummary] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [shakingRow, setShakingRow] = useState<number | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showGiveUpConfirm, setShowGiveUpConfirm] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [markedAbsentKeys, setMarkedAbsentKeys] = useState<Set<string>>(
    () => new Set()
  );

  useEffect(() => {
    setMarkedAbsentKeys(new Set());
  }, [activeGame?.gameId, activeGame?.targetToken]);

  const handledLaunchNonceRef = useRef<number | null>(null);
  const prevRankedTickRef = useRef<number | null>(null);

  const decodedFriendChallenge = useMemo(() => {
    if (!friendCodeInput.trim()) return null;
    return decodeChallengeCode(friendCodeInput);
  }, [friendCodeInput]);

  // Async lookup for custom / remote challenge codes (e.g., WRD-C5-XXXX)
  useEffect(() => {
    const trimmed = friendCodeInput.trim().toUpperCase();
    if (!trimmed || (decodedFriendChallenge && decodedFriendChallenge.valid)) {
      setRemoteChallengeLookup({ code: '', loading: false, data: null, error: null });
      return;
    }
    if (!onLookupChallengeCode || !/^WRD-C?[567]-[A-Z0-9]{3,8}$/.test(trimmed)) {
      setRemoteChallengeLookup({ code: trimmed, loading: false, data: null, error: null });
      return;
    }

    let cancelled = false;
    setRemoteChallengeLookup({ code: trimmed, loading: true, data: null, error: null });
    const timer = window.setTimeout(async () => {
      const res = await onLookupChallengeCode(trimmed);
      if (cancelled) return;
      setRemoteChallengeLookup({
        code: trimmed,
        loading: false,
        data: res.data,
        error: res.error,
      });
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [decodedFriendChallenge, friendCodeInput, onLookupChallengeCode]);

  const customWordsValidation = useMemo(
    () => validateCustomWordList(customWordsDraft, challengeLength),
    [challengeLength, customWordsDraft]
  );

  const launchNewSession = useCallback(
    (opts: {
      format: ActiveGameSession['format'];
      rated: boolean;
      lengthPref: LengthPreference;
      hardMode: boolean;
      tournamentId?: string;
      tournamentTitle?: string;
      overrideWord?: WordEntry;
      challengeCode?: string;
      challengeMode?: 'standard' | 'custom';
      challengeCreator?: string;
      challengeWords?: string[];
    }) => {
      const next = buildNewActiveGameSession({
        ...opts,
        profile,
        recentWords: recentMatches.slice(0, 8).map((m) => m.secretWord),
      });
      setShowBotLobby(false);
      setStatusMessage(null);
      setShowGiveUpConfirm(false);
      setCopiedShare(false);
      setCopiedChallengeSummary(false);
      onUpdateActiveGame(next);
    },
    [onUpdateActiveGame, profile, recentMatches]
  );

  // Handle external launch intents (HomeDashboard cards, Tournaments, etc.)
  useEffect(() => {
    if (!launchIntent || handledLaunchNonceRef.current === launchIntent.nonce) {
      return;
    }
    handledLaunchNonceRef.current = launchIntent.nonce;

    if (launchIntent.mode === 'bot') {
      setShowBotLobby(true);
      return;
    }

    setShowBotLobby(false);

    if (launchIntent.tournamentId) {
      launchNewSession({
        format: 'tournament',
        rated: true,
        lengthPref: launchIntent.wordLength || 5,
        hardMode: profile.hardModeDefault,
        tournamentId: launchIntent.tournamentId,
        tournamentTitle: launchIntent.tournamentTitle,
      });
      return;
    }

    if (launchIntent.isDailyChallenge) {
      setSelectedMode('daily');
      launchNewSession({
        format: 'daily',
        rated: true,
        lengthPref: 5,
        hardMode: profile.hardModeDefault,
      });
      return;
    }

    if (launchIntent.mode === 'blitz') {
      setSelectedMode('blitz');
      launchNewSession({
        format: 'blitz',
        rated: true,
        lengthPref: 'random',
        hardMode: false,
      });
      return;
    }

    const isRankedIntent = launchIntent.mode === 'ranked';
    setSelectedMode(isRankedIntent ? 'ranked' : 'casual');
    launchNewSession({
      format: 'standard',
      rated: isRankedIntent,
      lengthPref: isRankedIntent
        ? launchIntent.wordLength || 'random'
        : launchIntent.wordLength || casualLengthPref,
      hardMode: profile.hardModeDefault,
    });
  }, [
    casualLengthPref,
    launchIntent,
    launchNewSession,
    profile.hardModeDefault,
  ]);

  const challengeTotalRounds = activeGame?.challengeTotalRounds || 1;
  const challengeRoundIndex = activeGame?.challengeRoundIndex || 0;
  const challengeRoundResults = activeGame?.challengeRoundResults || [];
  const isRoundCompletePendingNext = Boolean(
    activeGame &&
      activeGame.format === 'challenge' &&
      !activeGame.completedMatch &&
      challengeRoundResults.length === challengeRoundIndex + 1 &&
      challengeRoundIndex + 1 < challengeTotalRounds
  );

  const isGameOver = activeGame
    ? activeGame.format === 'blitz'
      ? activeGame.blitzSummary !== null
      : activeGame.completedMatch !== null || isRoundCompletePendingNext
    : false;
  const isUnrated = profile.placementMatchesPlayed < 3;
  const league = getLeagueTier(profile.elo, isUnrated);

  // Subtle tick cue when ranked clock drops to <=15s while user is looking at PlayArena
  useEffect(() => {
    if (!activeGame || !activeGame.rated || activeGame.format === 'blitz' || isGameOver) {
      prevRankedTickRef.current = null;
      return;
    }
    const sec = activeGame.rankedSecondsLeft;
    if (
      sec > 0 &&
      sec <= 15 &&
      prevRankedTickRef.current !== null &&
      prevRankedTickRef.current !== sec
    ) {
      playTimerTickSound(profile.soundEnabled);
    }
    prevRankedTickRef.current = sec;
  }, [activeGame, isGameOver, profile.soundEnabled]);

  // Tab-Switch Fair Play Monitor during active Rated games
  useEffect(() => {
    if (
      !activeGame ||
      !activeGame.rated ||
      activeGame.format === 'blitz' ||
      activeGame.completedMatch !== null
    ) {
      return;
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        onUpdateActiveGame({
          ...activeGame,
          tabSwitchCount: activeGame.tabSwitchCount + 1,
          showFairPlayBanner: true,
        });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [activeGame, onUpdateActiveGame]);

  const triggerRowError = useCallback(
    (msg: string) => {
      playErrorSound(profile.soundEnabled);
      setStatusMessage(msg);
      setShakingRow(activeGame?.guesses.length ?? 0);
      window.setTimeout(() => {
        setShakingRow(null);
      }, 360);
    },
    [activeGame?.guesses.length, profile.soundEnabled]
  );

  const advanceBlitzRound = useCallback(
    (
      session: ActiveGameSession,
      solved: boolean,
      usedWord: string,
      guessCount: number,
      nextGuesses: string[],
      nextEvaluations: TileStatus[][]
    ) => {
      const nextLog: BlitzWordResult[] = [
        ...session.blitzLog,
        { word: usedWord, won: solved, guessesUsed: guessCount },
      ];
      const nextScore = solved ? session.blitzScore + 1 : session.blitzScore;
      const nextLives = solved ? session.blitzLives : session.blitzLives - 1;

      if (nextLives <= 0) {
        const summary = onCompleteBlitzRun({
          score: nextScore,
          wordsLog: nextLog,
          rated: session.rated,
          tournamentId: session.tournamentId,
        });
        onUpdateActiveGame({
          ...session,
          guesses: nextGuesses,
          evaluations: nextEvaluations,
          currentGuess: '',
          blitzLog: nextLog,
          blitzScore: nextScore,
          blitzLives: nextLives,
          blitzActive: false,
          blitzSummary: summary,
        });
        return;
      }

      setStatusMessage(
        solved ? `+1 Solved (${usedWord})!` : `Missed ${usedWord} · -1 Life`
      );

      const nextWord = selectWordForPlayer({
        mode: 'normal',
        playerElo: profile.elo,
        placementMatchesPlayed: profile.placementMatchesPlayed,
        wordLength: pickRandomWordLength(),
        recentWords: [
          ...nextLog.map((i) => i.word),
          ...recentMatches.slice(0, 8).map((m) => m.secretWord),
        ],
      });
      const nextToken = encodeSecretWord(nextWord.word, createSessionSalt());
      const nextLen: WordLength =
        nextWord.word.length === 6 || nextWord.word.length === 7
          ? nextWord.word.length
          : 5;
      const nextMaxGuesses = getMaxGuessesForLength(nextLen);

      onUpdateActiveGame({
        ...session,
        guesses: nextGuesses,
        evaluations: nextEvaluations,
        currentGuess: '',
        blitzLog: nextLog,
        blitzScore: nextScore,
        blitzLives: nextLives,
      });

      window.setTimeout(() => {
        onUpdateActiveGame((prev) => {
          if (!prev || prev.gameId !== session.gameId || prev.blitzSummary) {
            return prev;
          }
          return {
            ...prev,
            wordLength: nextLen,
            maxGuesses: nextMaxGuesses,
            targetToken: nextToken,
            targetTier: nextWord.tier,
            targetRating: nextWord.rating,
            targetHint: nextWord.hint,
            guesses: [],
            evaluations: [],
            currentGuess: '',
            blitzLog: nextLog,
            blitzScore: nextScore,
            blitzLives: nextLives,
            blitzActive: true,
          };
        });
      }, 650);
    },
    [
      onCompleteBlitzRun,
      onUpdateActiveGame,
      profile.elo,
      profile.placementMatchesPlayed,
      recentMatches,
    ]
  );

  const submitCurrentGuess = useCallback(() => {
    if (!activeGame || isGameOver) return;
    const len = activeGame.wordLength;
    const guess = activeGame.currentGuess;
    const secret = decodeSecretWord(activeGame.targetToken);

    if (guess.length < len) {
      triggerRowError('Not enough letters');
      return;
    }
    if (guess !== secret && !isValidGuessWord(guess, len)) {
      triggerRowError('Not in word list');
      return;
    }
    if (activeGame.hardMode && activeGame.format !== 'blitz') {
      const hardViolation = validateHardMode(
        guess,
        activeGame.guesses,
        activeGame.evaluations
      );
      if (hardViolation) {
        triggerRowError(hardViolation);
        return;
      }
    }

    const nextEval = evaluateGuess(guess, secret);
    const nextGuesses = [...activeGame.guesses, guess];
    const nextEvaluations = [...activeGame.evaluations, nextEval];
    const maxTries = activeGame.maxGuesses || getMaxGuessesForLength(len);
    const won = guess === secret;
    const lost = !won && nextGuesses.length >= maxTries;

    setStatusMessage(null);
    playSubmitSound(profile.soundEnabled);

    if (won) {
      playWinSound(profile.soundEnabled);
    } else {
      playFlipSound(profile.soundEnabled);
    }

    if (activeGame.format === 'blitz') {
      const startedSession = activeGame.blitzActive
        ? activeGame
        : { ...activeGame, blitzActive: true };
      if (won || lost) {
        advanceBlitzRound(
          startedSession,
          won,
          secret,
          nextGuesses.length,
          nextGuesses,
          nextEvaluations
        );
      } else {
        onUpdateActiveGame({
          ...startedSession,
          guesses: nextGuesses,
          evaluations: nextEvaluations,
          currentGuess: '',
        });
      }
      return;
    }

    if (won || lost) {
      const isMultiRoundChallenge =
        activeGame.format === 'challenge' &&
        (activeGame.challengeTotalRounds || 1) > 1;
      const roundIdx = activeGame.challengeRoundIndex || 0;
      const totalRounds = activeGame.challengeTotalRounds || 1;
      const nextRoundResults = isMultiRoundChallenge
        ? [
            ...(activeGame.challengeRoundResults || []),
            {
              word: secret,
              won,
              resigned: false,
              guessesUsed: nextGuesses.length,
              guesses: nextGuesses,
              evaluations: nextEvaluations,
              durationMs: Date.now() - activeGame.startedAtMs,
            },
          ]
        : activeGame.challengeRoundResults;

      if (isMultiRoundChallenge && roundIdx + 1 < totalRounds) {
        onUpdateActiveGame({
          ...activeGame,
          guesses: nextGuesses,
          evaluations: nextEvaluations,
          currentGuess: '',
          challengeRoundResults: nextRoundResults,
        });
        return;
      }

      const record = onCompleteMatch({
        mode: activeGame.rated ? 'ranked' : 'normal',
        wordEntry: {
          word: secret,
          tier: activeGame.targetTier,
          rating: activeGame.targetRating,
          hint: activeGame.targetHint,
        },
        wordLength: activeGame.wordLength,
        guesses: nextGuesses,
        evaluations: nextEvaluations,
        won,
        resigned: false,
        timedOut: false,
        tabSwitchCount: activeGame.rated ? activeGame.tabSwitchCount : 0,
        durationMs: Date.now() - activeGame.startedAtMs,
        hintsUsed: activeGame.hintsUsed,
        tournamentId: activeGame.tournamentId,
        hardMode: activeGame.hardMode,
        isDailyChallenge: activeGame.format === 'daily',
        dailyDate: activeGame.format === 'daily' ? getTodayDateKey() : undefined,
        challengeCode: activeGame.challengeCode,
      });
      onUpdateActiveGame({
        ...activeGame,
        guesses: nextGuesses,
        evaluations: nextEvaluations,
        currentGuess: '',
        challengeRoundResults: nextRoundResults,
        completedMatch: record,
      });
    } else {
      onUpdateActiveGame({
        ...activeGame,
        guesses: nextGuesses,
        evaluations: nextEvaluations,
        currentGuess: '',
      });
    }
  }, [
    activeGame,
    advanceBlitzRound,
    isGameOver,
    onCompleteMatch,
    onUpdateActiveGame,
    profile.soundEnabled,
    triggerRowError,
  ]);

  const handleConfirmGiveUp = useCallback(() => {
    if (!activeGame || isGameOver) return;
    playResignSound(profile.soundEnabled);
    setShowGiveUpConfirm(false);
    setStatusMessage(null);

    const secret = decodeSecretWord(activeGame.targetToken);

    if (activeGame.format === 'blitz') {
      const startedSession = activeGame.blitzActive
        ? activeGame
        : { ...activeGame, blitzActive: true };
      advanceBlitzRound(
        startedSession,
        false,
        secret,
        activeGame.guesses.length,
        activeGame.guesses,
        activeGame.evaluations
      );
      return;
    }

    const isMultiRoundChallenge =
      activeGame.format === 'challenge' &&
      (activeGame.challengeTotalRounds || 1) > 1;
    const roundIdx = activeGame.challengeRoundIndex || 0;
    const totalRounds = activeGame.challengeTotalRounds || 1;
    const nextRoundResults = isMultiRoundChallenge
      ? [
          ...(activeGame.challengeRoundResults || []),
          {
            word: secret,
            won: false,
            resigned: true,
            guessesUsed: activeGame.guesses.length,
            guesses: activeGame.guesses,
            evaluations: activeGame.evaluations,
            durationMs: Date.now() - activeGame.startedAtMs,
          },
        ]
      : activeGame.challengeRoundResults;

    if (isMultiRoundChallenge && roundIdx + 1 < totalRounds) {
      onUpdateActiveGame({
        ...activeGame,
        currentGuess: '',
        challengeRoundResults: nextRoundResults,
      });
      return;
    }

    const record = onCompleteMatch({
      mode: activeGame.rated ? 'ranked' : 'normal',
      wordEntry: {
        word: secret,
        tier: activeGame.targetTier,
        rating: activeGame.targetRating,
        hint: activeGame.targetHint,
      },
      wordLength: activeGame.wordLength,
      guesses: activeGame.guesses,
      evaluations: activeGame.evaluations,
      won: false,
      resigned: true,
      timedOut: false,
      tabSwitchCount: activeGame.rated ? activeGame.tabSwitchCount : 0,
      durationMs: Date.now() - activeGame.startedAtMs,
      hintsUsed: activeGame.hintsUsed,
      tournamentId: activeGame.tournamentId,
      hardMode: activeGame.hardMode,
      isDailyChallenge: activeGame.format === 'daily',
      dailyDate: activeGame.format === 'daily' ? getTodayDateKey() : undefined,
      challengeCode: activeGame.challengeCode,
    });
    onUpdateActiveGame({
      ...activeGame,
      currentGuess: '',
      challengeRoundResults: nextRoundResults,
      completedMatch: record,
    });
  }, [
    activeGame,
    advanceBlitzRound,
    isGameOver,
    onCompleteMatch,
    onUpdateActiveGame,
    profile.soundEnabled,
  ]);

  const handleAdvanceChallengeRound = useCallback(() => {
    if (!activeGame || !activeGame.challengeTokens) return;
    const nextIdx = (activeGame.challengeRoundIndex ?? 0) + 1;
    const nextToken = activeGame.challengeTokens[nextIdx];
    if (!nextToken) return;
    setStatusMessage(null);
    setShowGiveUpConfirm(false);
    setMarkedAbsentKeys(new Set());
    onUpdateActiveGame({
      ...activeGame,
      challengeRoundIndex: nextIdx,
      targetToken: nextToken,
      targetTier: 'medium',
      targetRating: 1300,
      targetHint: 'Custom Friend Challenge word',
      guesses: [],
      evaluations: [],
      currentGuess: '',
      startedAtMs: Date.now(),
    });
  }, [activeGame, onUpdateActiveGame]);

  const canUseHints = Boolean(
    activeGame &&
      activeGame.format === 'standard' &&
      !activeGame.rated &&
      !isGameOver
  );

  const handleRequestHint = () => {
    if (!activeGame || !canUseHints) return;
    if (activeGame.hintsUsed >= MAX_CASUAL_HINTS) return;

    const secret = decodeSecretWord(activeGame.targetToken);
    const res = generateProgressiveHint({
      secretWord: secret,
      categoryHint: activeGame.targetHint,
      guesses: activeGame.guesses,
      evaluations: activeGame.evaluations,
      currentHintsUsed: activeGame.hintsUsed,
      revealedPositions: activeGame.revealedPositions,
    });
    if (!res) return;

    playKeySound(profile.soundEnabled);
    onUpdateActiveGame({
      ...activeGame,
      hintsUsed: res.tier,
      hintMessages: [...activeGame.hintMessages, res.text],
      revealedPositions:
        res.revealedPosition !== undefined
          ? [...activeGame.revealedPositions, res.revealedPosition]
          : activeGame.revealedPositions,
    });
  };

  const handleKeyInput = useCallback(
    (key: string) => {
      if (!activeGame || showBotLobby || isGameOver || showHelp || showGiveUpConfirm) {
        return;
      }

      let nextSession = activeGame;
      if (
        activeGame.format === 'blitz' &&
        !activeGame.blitzActive &&
        /^[A-Z]$/.test(key)
      ) {
        nextSession = { ...activeGame, blitzActive: true };
      }

      if (key === 'ENTER') {
        submitCurrentGuess();
        return;
      }
      if (key === 'BACKSPACE') {
        if (nextSession.currentGuess.length > 0) {
          onUpdateActiveGame({
            ...nextSession,
            currentGuess: nextSession.currentGuess.slice(0, -1),
          });
          setStatusMessage(null);
          playKeySound(profile.soundEnabled);
        }
        return;
      }
      if (/^[A-Z]$/.test(key) && nextSession.currentGuess.length < nextSession.wordLength) {
        onUpdateActiveGame({
          ...nextSession,
          currentGuess: nextSession.currentGuess + key,
        });
        setStatusMessage(null);
        playKeySound(profile.soundEnabled);
      }
    },
    [
      activeGame,
      isGameOver,
      onUpdateActiveGame,
      profile.soundEnabled,
      showBotLobby,
      showGiveUpConfirm,
      showHelp,
      submitCurrentGuess,
    ]
  );

  useEffect(() => {
    if (!activeGame || showBotLobby) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (showHelp) setShowHelp(false);
        if (showGiveUpConfirm) setShowGiveUpConfirm(false);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        handleKeyInput('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyInput('BACKSPACE');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKeyInput(e.key.toUpperCase());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeGame, handleKeyInput, showBotLobby, showGiveUpConfirm, showHelp]);

  const keyboardStates = useMemo(
    () =>
      activeGame
        ? getKeyboardStates(activeGame.guesses, activeGame.evaluations)
        : {},
    [activeGame]
  );

  const matchReview = useMemo(
    () =>
      activeGame?.completedMatch
        ? evaluateMatchAccuracy(activeGame.completedMatch)
        : null,
    [activeGame?.completedMatch]
  );

  const handleCopyShareResult = () => {
    if (!activeGame?.completedMatch) return;
    const text = formatShareText(activeGame.completedMatch);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedShare(true);
    window.setTimeout(() => setCopiedShare(false), 2000);
  };

  const activeWordLength = activeGame?.wordLength || 5;
  const activeMaxGuesses =
    activeGame?.maxGuesses || getMaxGuessesForLength(activeWordLength);
  const tileSizeClass =
    activeWordLength === 7
      ? 'w-[40px] h-[42px] sm:w-[46px] sm:h-[48px] text-lg sm:text-xl'
      : activeWordLength === 6
      ? 'w-[45px] h-[48px] sm:w-[52px] sm:h-[54px] text-xl'
      : 'w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] text-2xl';

  const keyboardRows = profile.swapEnterBackspace
    ? SWAPPED_KEYBOARD_ROWS
    : STANDARD_KEYBOARD_ROWS;

  // Render Bot Lobby Mode (when no active match & user chose Play Bots)
  if (showBotLobby && !activeGame) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => {
              setShowBotLobby(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Play Menu</span>
          </button>
          <span className="text-xs text-[var(--text-secondary)]">
            Practice Arena · Bots stay isolated from Public Leaderboards &amp; Community
          </span>
        </div>

        <PlayBots
          profile={profile}
          theme={theme}
          embedded
          onCompleteBotMatch={onCompleteBotMatch}
          onOpenAnalysis={onOpenFullAnalysis}
        />
      </div>
    );
  }

  // Render Ultra-Simple 4-Mode Card Setup when activeGame === null
  if (!activeGame) {
    const placementStepNumber = Math.min(3, profile.placementMatchesPlayed + 1);
    const hasSeedText = Boolean(friendCodeInput.trim());

    const handleStartSelectedMode = () => {
      if (selectedMode === 'ranked') {
        launchNewSession({
          format: 'standard',
          rated: true,
          lengthPref: 'random',
          hardMode: setupHardMode,
        });
        return;
      }
      if (selectedMode === 'blitz') {
        launchNewSession({
          format: 'blitz',
          rated: true,
          lengthPref: 'random',
          hardMode: false,
        });
        return;
      }
      if (selectedMode === 'daily') {
        launchNewSession({
          format: 'daily',
          rated: true,
          lengthPref: 5,
          hardMode: setupHardMode,
        });
        return;
      }
      launchNewSession({
        format: 'standard',
        rated: false,
        lengthPref: casualLengthPref,
        hardMode: setupHardMode,
      });
    };

    const remoteMatch = remoteChallengeLookup.data;
    const canJoinChallenge = Boolean(
      (decodedFriendChallenge?.valid && decodedFriendChallenge.wordEntry) ||
        (remoteMatch && remoteMatch.words.length > 0)
    );

    const handleJoinFriendCode = async () => {
      if (decodedFriendChallenge?.valid && decodedFriendChallenge.wordEntry && decodedFriendChallenge.code) {
        const chosenEntry = decodedFriendChallenge.wordEntry;
        const chosenLen: WordLength =
          chosenEntry.word.length === 6 || chosenEntry.word.length === 7
            ? chosenEntry.word.length
            : 5;
        launchNewSession({
          format: 'challenge',
          rated: false,
          lengthPref: chosenLen,
          hardMode: setupHardMode,
          overrideWord: chosenEntry,
          challengeCode: decodedFriendChallenge.code,
          challengeMode: 'standard',
        });
        return;
      }

      let resolved = remoteMatch;
      if (!resolved && onLookupChallengeCode && friendCodeInput.trim()) {
        const res = await onLookupChallengeCode(friendCodeInput.trim().toUpperCase());
        resolved = res.data;
      }
      if (!resolved || resolved.words.length === 0) return;

      launchNewSession({
        format: 'challenge',
        rated: false,
        lengthPref: resolved.wordLength,
        hardMode: setupHardMode,
        challengeCode: resolved.code,
        challengeMode: resolved.mode,
        challengeCreator: resolved.creatorUsername,
        challengeWords: resolved.words,
      });
    };

    const handleGenerateCustomChallenge = async () => {
      if (customSaveBusy || !customWordsValidation.valid) return;
      setCustomSaveBusy(true);
      setCustomSaveError(null);
      const code = generateCustomChallengeCode(challengeLength);
      try {
        if (onSaveCustomChallenge) {
          const res = await onSaveCustomChallenge({
            code,
            mode: 'custom',
            wordLength: challengeLength,
            words: customWordsValidation.words,
          });
          if (!res.ok) {
            setCustomSaveError(res.error || 'Unable to save custom challenge.');
            return;
          }
        }
        setGeneratedCustomMeta({
          code,
          wordLength: challengeLength,
          wordCount: customWordsValidation.words.length,
          words: customWordsValidation.words,
        });
        setCopiedChallengeCode(false);
      } finally {
        setCustomSaveBusy(false);
      }
    };

    const modeCards = [
      {
        id: 'ranked' as const,
        title: 'Ranked',
        subtitle: 'Random 5–7 letters • Affects Elo',
        icon: Swords,
      },
      {
        id: 'blitz' as const,
        title: 'Blitz',
        subtitle: '3-minute survival • Fast-paced Elo',
        icon: Zap,
      },
      {
        id: 'casual' as const,
        title: 'Normal (Casual)',
        subtitle: 'Unrated practice • Hints enabled',
        icon: Gamepad2,
      },
      {
        id: 'daily' as const,
        title: 'Daily Challenge',
        subtitle: '1 global puzzle every 24 hours',
        icon: CalendarCheck,
      },
    ];

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
              Play Werdull
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Pick a mode and jump straight into a match
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={
                profile.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'
              }
              className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {profile.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowHelp(true)}
              aria-label="How to Play"
              className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_320px] gap-6 items-start">
          {/* Ultra-Simple 4-Mode Setup Card */}
          <section
            data-testid="new-game-setup"
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 space-y-5"
          >
            {/* 4 Big Obvious Mode Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {modeCards.map((card) => {
                const Icon = card.icon;
                const active = selectedMode === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    data-testid={`mode-card-${card.id}`}
                    onClick={() => setSelectedMode(card.id)}
                    style={
                      active
                        ? {
                            borderColor: 'var(--accent)',
                            backgroundColor: 'var(--bg-elevated)',
                          }
                        : undefined
                    }
                    className={`text-left p-4 sm:p-5 rounded-xl border-2 transition-colors flex items-start gap-3.5 ${
                      active
                        ? ''
                        : 'bg-[var(--bg-sidebar)] border-[var(--border-subtle)] hover:border-[var(--text-muted)]'
                    }`}
                  >
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent)'
                          : 'var(--bg-surface)',
                        color: active ? 'var(--accent-text)' : 'var(--accent)',
                      }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base text-[var(--text-primary)]">
                        {card.title}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] mt-1 leading-snug">
                        {card.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Casual Word Length Pill Selector (shown when Normal/Casual is selected) */}
            {selectedMode === 'casual' && (
              <div
                data-testid="casual-length-selector"
                className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3"
              >
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Word Length
                </span>
                <div className="inline-flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'random', label: 'Random (5–7)' },
                      { id: 5, label: '5-Letter' },
                      { id: 6, label: '6-Letter' },
                      { id: 7, label: '7-Letter' },
                    ] as const
                  ).map((pill) => {
                    const isSelected = casualLengthPref === pill.id;
                    return (
                      <button
                        key={String(pill.id)}
                        type="button"
                        data-testid={`casual-length-${pill.id}`}
                        onClick={() => {
                          setCasualLengthPref(pill.id);
                          onChangePreferredLength(pill.id);
                        }}
                        style={
                          isSelected
                            ? {
                                backgroundColor: 'var(--accent)',
                                color: 'var(--accent-text)',
                                borderColor: 'var(--accent)',
                              }
                            : undefined
                        }
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                          isSelected
                            ? ''
                            : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Prominent Primary Start Game CTA */}
            <button
              type="button"
              data-testid="start-game-btn"
              onClick={handleStartSelectedMode}
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
              className="w-full py-3.5 px-5 rounded-xl font-display font-bold text-base inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Game</span>
            </button>

            {/* Neat Secondary Row: Friend Challenge Seed Code & Play Bots + Hard Mode */}
            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="flex-1 flex items-center gap-2">
                  <label htmlFor="challenge-code-input" className="sr-only">
                    Friend Challenge Seed Code
                  </label>
                  <input
                    id="challenge-code-input"
                    data-testid="challenge-code-input"
                    type="text"
                    maxLength={20}
                    value={friendCodeInput}
                    onChange={(e) =>
                      setFriendCodeInput(e.target.value.toUpperCase())
                    }
                    placeholder="Seed (WRD-5-042 or WRD-C5)"
                    className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-xs tracking-wider uppercase placeholder:normal-case text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {hasSeedText && (
                    <button
                      type="button"
                      data-testid="join-challenge-btn"
                      disabled={!canJoinChallenge || remoteChallengeLookup.loading}
                      onClick={() => void handleJoinFriendCode()}
                      className="px-3 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {remoteChallengeLookup.loading ? 'Checking...' : 'Play Seed'}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="toggle-seed-creator-btn"
                    onClick={() => setShowSeedCreator((v) => !v)}
                    className="px-2.5 py-2 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{showSeedCreator ? 'Hide Seed' : 'Create Seed'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="open-play-bots-btn"
                    onClick={() => setShowBotLobby(true)}
                    className="px-2.5 py-2 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Play Bots</span>
                  </button>

                  {selectedMode !== 'blitz' && (
                    <button
                      type="button"
                      onClick={() => {
                        setSetupHardMode((v) => !v);
                        onToggleHardModeDefault();
                      }}
                      aria-pressed={setupHardMode}
                      title="Must reuse revealed green and yellow letters"
                      className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                        setupHardMode
                          ? 'bg-amber-950/50 border-amber-700/60 text-amber-300'
                          : 'bg-[var(--bg-sidebar)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {setupHardMode ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                      <span>Hard: {setupHardMode ? 'On' : 'Off'}</span>
                    </button>
                  )}
                </div>
              </div>

              {hasSeedText && (
                <div
                  data-testid="challenge-lookup-status"
                  className={`text-xs ${
                    canJoinChallenge
                      ? 'text-emerald-400'
                      : remoteChallengeLookup.loading
                      ? 'text-[var(--text-secondary)]'
                      : 'text-rose-400'
                  }`}
                >
                  {decodedFriendChallenge?.valid
                    ? `Ready: ${decodedFriendChallenge.code} (${decodedFriendChallenge.wordLength}-Letter Standard board)`
                    : remoteChallengeLookup.loading
                    ? 'Looking up challenge code...'
                    : remoteMatch
                    ? `Ready: ${remoteMatch.code} · ${remoteMatch.words.length}-Round ${
                        remoteMatch.mode === 'custom' ? 'Custom' : 'Standard'
                      } Challenge by ${remoteMatch.creatorUsername} (${remoteMatch.wordLength}L)`
                    : remoteChallengeLookup.error
                    ? remoteChallengeLookup.error
                    : /^WRD-C[567]-/.test(friendCodeInput.trim().toUpperCase())
                    ? 'Challenge code not found. Verify the exact code from your friend.'
                    : decodedFriendChallenge?.error}
                </div>
              )}

              {showSeedCreator && (
                <div
                  data-testid="challenge-setup-panel"
                  className="p-4 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-3.5"
                >
                  {/* Mode Selector: Standard vs Custom Word List */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center p-1 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                      <button
                        type="button"
                        data-testid="challenge-mode-standard"
                        onClick={() => {
                          setChallengeSetupMode('standard');
                          setCustomSaveError(null);
                        }}
                        style={
                          challengeSetupMode === 'standard'
                            ? {
                                backgroundColor: 'var(--accent)',
                                color: 'var(--accent-text)',
                              }
                            : undefined
                        }
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                          challengeSetupMode === 'standard'
                            ? ''
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        Standard Mode
                      </button>
                      <button
                        type="button"
                        data-testid="challenge-mode-custom"
                        onClick={() => {
                          setChallengeSetupMode('custom');
                          setCustomSaveError(null);
                        }}
                        style={
                          challengeSetupMode === 'custom'
                            ? {
                                backgroundColor: 'var(--accent)',
                                color: 'var(--accent-text)',
                              }
                            : undefined
                        }
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                          challengeSetupMode === 'custom'
                            ? ''
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        Custom Word List (1–5)
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {([5, 6, 7] as WordLength[]).map((len) => (
                        <button
                          key={len}
                          type="button"
                          data-testid={`challenge-length-${len}`}
                          onClick={() => {
                            setChallengeLength(len);
                            setGeneratedChallenge(generateChallengeCode(len));
                            setGeneratedCustomMeta(null);
                            setCopiedChallengeCode(false);
                          }}
                          style={
                            challengeLength === len
                              ? {
                                  backgroundColor: 'var(--accent)',
                                  color: 'var(--accent-text)',
                                }
                              : undefined
                          }
                          className={`px-2 py-1 rounded text-xs font-mono font-bold transition-colors ${
                            challengeLength === len
                              ? ''
                              : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {len}L
                        </button>
                      ))}
                    </div>
                  </div>

                  {challengeSetupMode === 'standard' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
                      <span
                        data-testid="generated-challenge-code"
                        className="font-mono font-bold text-base tracking-wider text-[var(--text-primary)]"
                      >
                        {generatedChallenge.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="regenerate-challenge-code"
                          onClick={() => {
                            setGeneratedChallenge(
                              generateChallengeCode(challengeLength)
                            );
                            setCopiedChallengeCode(false);
                          }}
                          className="px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>New</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (navigator.clipboard?.writeText) {
                              navigator.clipboard
                                .writeText(generatedChallenge.code)
                                .catch(() => {});
                            }
                            if (onSaveCustomChallenge) {
                              void onSaveCustomChallenge({
                                code: generatedChallenge.code,
                                mode: 'standard',
                                wordLength: challengeLength,
                                words: [generatedChallenge.wordEntry.word],
                              });
                            }
                            setCopiedChallengeCode(true);
                            window.setTimeout(
                              () => setCopiedChallengeCode(false),
                              1800
                            );
                          }}
                          className="px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1"
                        >
                          {copiedChallengeCode ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const entry = generatedChallenge.wordEntry;
                            const len: WordLength =
                              entry.word.length === 6 || entry.word.length === 7
                                ? entry.word.length
                                : 5;
                            if (onSaveCustomChallenge) {
                              void onSaveCustomChallenge({
                                code: generatedChallenge.code,
                                mode: 'standard',
                                wordLength: len,
                                words: [entry.word],
                              });
                            }
                            launchNewSession({
                              format: 'challenge',
                              rated: false,
                              lengthPref: len,
                              hardMode: setupHardMode,
                              overrideWord: entry,
                              challengeCode: generatedChallenge.code,
                              challengeMode: 'standard',
                            });
                          }}
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-text)',
                          }}
                          className="px-2.5 py-1 rounded-md text-xs font-semibold"
                        >
                          Play
                        </button>
                      </div>
                    </div>
                  ) : generatedCustomMeta ? (
                    <div
                      data-testid="generated-custom-challenge-box"
                      className="space-y-2.5 p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div
                            data-testid="generated-challenge-code"
                            className="font-mono font-bold text-base tracking-wider text-[var(--text-primary)]"
                          >
                            {generatedCustomMeta.code}
                          </div>
                          <div
                            data-testid="custom-words-hidden-badge"
                            className="text-[11px] text-emerald-400 font-medium mt-0.5"
                          >
                            Secret words hidden · {generatedCustomMeta.wordCount}-round {generatedCustomMeta.wordLength}L challenge (Unrated)
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setGeneratedCustomMeta(null);
                              setCustomWordsDraft(['']);
                            }}
                            className="px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          >
                            New List
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (navigator.clipboard?.writeText) {
                                navigator.clipboard
                                  .writeText(generatedCustomMeta.code)
                                  .catch(() => {});
                              }
                              setCopiedChallengeCode(true);
                              window.setTimeout(
                                () => setCopiedChallengeCode(false),
                                1800
                              );
                            }}
                            className="px-2.5 py-1 rounded-md bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1"
                          >
                            {copiedChallengeCode ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            data-testid="play-generated-custom-btn"
                            onClick={() => {
                              launchNewSession({
                                format: 'challenge',
                                rated: false,
                                lengthPref: generatedCustomMeta.wordLength,
                                hardMode: setupHardMode,
                                challengeCode: generatedCustomMeta.code,
                                challengeMode: 'custom',
                                challengeCreator: profile.username,
                                challengeWords: generatedCustomMeta.words,
                              });
                            }}
                            style={{
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-text)',
                            }}
                            className="px-2.5 py-1 rounded-md text-xs font-semibold"
                          >
                            Play
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      data-testid="custom-word-list-builder"
                      className="space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                        <span>
                          Enter 1–5 secret {challengeLength}-letter words (A–Z only, does not affect ranked Elo)
                        </span>
                        {customWordsDraft.length < 5 && (
                          <button
                            type="button"
                            data-testid="add-custom-word-btn"
                            onClick={() =>
                              setCustomWordsDraft((prev) =>
                                prev.length < 5 ? [...prev, ''] : prev
                              )
                            }
                            style={{ color: 'var(--accent)' }}
                            className="font-semibold inline-flex items-center gap-1 hover:underline shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Word</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {customWordsDraft.map((wordVal, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <span className="text-[11px] font-mono text-[var(--text-muted)] w-4 shrink-0">
                              {idx + 1}.
                            </span>
                            <input
                              type="text"
                              data-testid={`custom-word-input-${idx}`}
                              maxLength={challengeLength + 2}
                              value={wordVal}
                              onChange={(e) => {
                                const val = e.target.value.toUpperCase();
                                setCustomWordsDraft((prev) =>
                                  prev.map((item, i) => (i === idx ? val : item))
                                );
                                if (customSaveError) setCustomSaveError(null);
                              }}
                              placeholder={`${challengeLength}-letter word`}
                              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono text-xs uppercase tracking-wider text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                            />
                            {customWordsDraft.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomWordsDraft((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                aria-label={`Remove word ${idx + 1}`}
                                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {!customWordsValidation.valid &&
                        customWordsDraft.some((w) => w.trim().length > 0) && (
                          <div
                            data-testid="custom-word-validation-error"
                            className="text-[11px] text-rose-400"
                          >
                            {customWordsValidation.errors[0]}
                          </div>
                        )}

                      {customSaveError && (
                        <div className="text-[11px] text-rose-400">
                          {customSaveError}
                        </div>
                      )}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          data-testid="generate-custom-challenge-btn"
                          disabled={customSaveBusy || !customWordsValidation.valid}
                          onClick={() => void handleGenerateCustomChallenge()}
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-text)',
                          }}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {customSaveBusy
                            ? 'Saving Challenge...'
                            : 'Generate Challenge Code'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Right Player Status Card */}
          <aside className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                  <CountryFlag
                    code={profile.countryCode}
                    name={profile.countryName}
                    size="sm"
                  />
                  <ClubTagBadge tag={userClub?.tag} />
                  <PlayerTag tagId={profile.equippedTag} />
                  <span
                    className="truncate font-semibold"
                    style={getUsernameStyle(
                      profile.usernameColor,
                      profile.usernameFont
                    )}
                  >
                    {profile.username}
                  </span>
                </div>
                {isUnrated ? (
                  <div className="mt-1.5">
                    <span className="px-2 py-0.5 rounded bg-slate-500/20 border border-slate-400/30 text-xs font-semibold text-[var(--text-secondary)]">
                      Unrated (Placement {profile.placementMatchesPlayed}/3)
                    </span>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="font-mono tabular-nums font-bold text-3xl text-[var(--text-primary)]">
                      {profile.elo}
                    </span>
                    <span className={`text-sm font-semibold ${league.colorClass}`}>
                      {league.tier}
                    </span>
                  </div>
                )}
              </div>
              <RankEmblem elo={profile.elo} isUnrated={isUnrated} size="lg" />
            </div>

            {isUnrated && (
              <div className="p-3 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] leading-relaxed">
                Next Placement Match:{' '}
                <strong className="text-[var(--text-primary)]">
                  {placementStepNumber}/3 ({PLACEMENT_LABELS[placementStepNumber - 1]} Pool)
                </strong>
                . Finish 3 Rated games to reveal your official rating.
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[var(--bg-sidebar)]">
                <div className="text-[var(--text-secondary)]">Blitz Elo</div>
                <div className="font-mono font-bold text-lg text-[var(--text-primary)] mt-0.5">
                  {profile.blitzElo}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-sidebar)]">
                <div className="text-[var(--text-secondary)]">Win Streak</div>
                <div className="font-mono font-bold text-lg text-[var(--text-primary)] mt-0.5">
                  {profile.currentStreak}
                </div>
              </div>
            </div>

            <div className="text-xs text-[var(--text-secondary)] space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
              <div className="font-semibold text-[var(--text-primary)]">
                Quick Rules
              </div>
              <p>· Ranked &amp; Blitz use random 5–7 letter words every match.</p>
              <p>· 5 &amp; 6-letter words get 6 tries; 7-letter words get 7 tries.</p>
              <p>· Normal (Casual) unlocks hints and lets you pick word length.</p>
            </div>
          </aside>
        </div>

        {/* How to Play Modal */}
        {showHelp && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="how-to-play-title"
            className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          >
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl max-w-md w-full p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2
                  id="how-to-play-title"
                  className="font-display font-bold text-xl text-[var(--text-primary)]"
                >
                  How to Play Werdull
                </h2>
                <button
                  type="button"
                  onClick={() => setShowHelp(false)}
                  aria-label="Close How to Play"
                  className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Guess the secret 5 or 6-letter word in 6 tries, or a 7-letter word in 7 tries. Each guess must be a valid word.
              </p>

              <div className="space-y-2.5 text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-3">
                  <span
                    style={{
                      backgroundColor: theme.correctHex,
                      color: getContrastTextHex(theme.correctHex),
                    }}
                    className="w-8 h-8 rounded font-mono font-bold flex items-center justify-center shrink-0"
                  >
                    C
                  </span>
                  <span>Exact match: Letter is in the word and in the right spot.</span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    style={{
                      backgroundColor: theme.presentHex,
                      color: getContrastTextHex(theme.presentHex),
                    }}
                    className="w-8 h-8 rounded font-mono font-bold flex items-center justify-center shrink-0"
                  >
                    R
                  </span>
                  <span>Partial match: Letter is in the word, in a different spot.</span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    style={{
                      backgroundColor: theme.absentHex,
                      color: getContrastTextHex(theme.absentHex),
                    }}
                    className="w-8 h-8 rounded font-mono font-bold flex items-center justify-center shrink-0"
                  >
                    Z
                  </span>
                  <span>Absent: Letter is not in the word in any spot.</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Active Match UI (Persisted across tab switches!)
  const isPlacing = activeGame.rated && profile.placementMatchesPlayed < 3;
  const placementStepNumber = Math.min(3, profile.placementMatchesPlayed + 1);
  const completedMatch = activeGame.completedMatch;
  const blitzSummary = activeGame.blitzSummary;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-6">
      {/* Top Active Match Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
              {activeGame.format === 'tournament'
                ? activeGame.tournamentTitle || 'Tournament Match'
                : activeGame.format === 'blitz'
                ? 'Word Blitz'
                : activeGame.format === 'daily'
                ? 'Daily Challenge'
                : activeGame.format === 'challenge'
                ? 'Friend Challenge'
                : activeGame.rated
                ? 'Ranked Arena'
                : 'Casual Play'}
            </h1>
            {activeGame.format === 'challenge' && activeGame.challengeCode && (
              <span
                data-testid="active-challenge-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[11px] font-mono font-semibold"
              >
                <Users className="w-3 h-3" />
                <span>
                  Seed {activeGame.challengeCode}
                  {(activeGame.challengeTotalRounds || 1) > 1
                    ? ` · Round ${(activeGame.challengeRoundIndex || 0) + 1}/${activeGame.challengeTotalRounds}`
                    : ''}
                </span>
              </span>
            )}
            {activeGame.format === 'daily' && (
              <span
                data-testid="daily-challenge-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[11px] font-semibold"
              >
                <CalendarCheck className="w-3 h-3" />
                <span>Daily Rated · {getTodayDateKey()}</span>
              </span>
            )}
            {activeGame.format === 'tournament' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-300 text-[11px] font-semibold">
                <Swords className="w-3 h-3" />
                <span>Arena Tournament</span>
              </span>
            )}
            {activeGame.hardMode && activeGame.format !== 'blitz' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/50 border border-amber-700/60 text-amber-300 text-[11px] font-semibold">
                <Lock className="w-3 h-3" />
                <span>Hard Mode</span>
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {activeGame.format === 'blitz'
              ? `3-Minute Survival Rush (3 Strikes · Random 5–7L · Now ${activeWordLength}L / ${activeMaxGuesses} Tries)`
              : activeGame.format === 'challenge'
              ? `${
                  activeGame.challengeMode === 'custom'
                    ? `Custom Word List${
                        activeGame.challengeCreator
                          ? ` by ${activeGame.challengeCreator}`
                          : ''
                      } · Round ${(activeGame.challengeRoundIndex || 0) + 1}/${
                        activeGame.challengeTotalRounds || 1
                      }`
                    : `Deterministic ${activeWordLength}L Head-to-Head Board`
                } (${activeMaxGuesses} Tries) · Unrated (No Ranked Elo Change)`
              : activeGame.rated
              ? isPlacing
                ? `Unrated (Placement ${profile.placementMatchesPlayed}/3) · Match ${placementStepNumber} (${PLACEMENT_LABELS[placementStepNumber - 1]} Pool) · ${activeWordLength}L`
                : `Ranked ${activeWordLength}L (${activeMaxGuesses} Tries) · Pool ~${activeGame.targetRating}`
              : `Casual ${activeWordLength}L (${activeMaxGuesses} Tries) · Unrated Free Play (Hints Enabled)`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isGameOver && (
            <button
              type="button"
              onClick={() => setShowGiveUpConfirm(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-rose-400 hover:border-rose-500/50 transition-colors whitespace-nowrap shrink-0"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{activeGame.format === 'blitz' ? 'Skip (-1 Life)' : 'Give Up'}</span>
            </button>
          )}

          {(completedMatch || blitzSummary) && (
            <button
              type="button"
              onClick={() => onUpdateActiveGame(null)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>New Game Setup</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={
              profile.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'
            }
            className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            {profile.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowHelp(true)}
            aria-label="How to Play"
            className="p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Subtle Fair Play Tab-Switch Warning Banner (Rated Mode) */}
      {activeGame.rated &&
        activeGame.format !== 'blitz' &&
        activeGame.showFairPlayBanner && (
          <div
            data-testid="fair-play-banner"
            role="alert"
            className="mt-4 px-4 py-2.5 rounded-lg bg-amber-950/45 border border-amber-700/60 text-xs text-amber-200 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Fair Play Monitor: {activeGame.tabSwitchCount} external tab switch
                {activeGame.tabSwitchCount > 1 ? 'es' : ''} detected during this Rated game.
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateActiveGame({ ...activeGame, showFairPlayBanner: false })
              }
              aria-label="Dismiss Fair Play Warning"
              className="text-amber-300 hover:text-amber-100 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

      {/* Main Arena Split: Board + Keyboard & Telemetry/Report Panel */}
      <div className="mt-5 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
        {/* Left/Center Playfield */}
        <div className="flex flex-col items-center">
          <div className="h-8 mb-2 flex items-center justify-center">
            {statusMessage && (
              <div
                role="status"
                aria-live="polite"
                className="px-3.5 py-1 rounded-md bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-semibold tracking-tight"
              >
                {statusMessage}
              </div>
            )}
          </div>

          {/* Dynamic 5/6/7 x 6/7 Tactile Wordle Grid */}
          <div
            style={{
              gridTemplateRows: `repeat(${activeMaxGuesses}, minmax(0, 1fr))`,
            }}
            className="grid gap-1.5 select-none"
            aria-label={`${activeWordLength} by ${activeMaxGuesses} Werdull Board`}
            data-testid="wordle-board"
          >
            {Array.from({ length: activeMaxGuesses }).map((_, rowIdx) => {
              const isSubmitted = rowIdx < activeGame.guesses.length;
              const isCurrent = rowIdx === activeGame.guesses.length && !isGameOver;
              const rowWord = isSubmitted
                ? activeGame.guesses[rowIdx]
                : isCurrent
                ? activeGame.currentGuess
                : '';
              const rowEval = isSubmitted ? activeGame.evaluations[rowIdx] : null;
              const isShaking = shakingRow === rowIdx;
              const isWinningRow = Boolean(
                rowEval && rowEval.every((tileStatus) => tileStatus === 'correct')
              );

              return (
                <div
                  key={rowIdx}
                  style={{
                    gridTemplateColumns: `repeat(${activeWordLength}, minmax(0, 1fr))`,
                  }}
                  className={`grid gap-1.5 ${isShaking ? 'animate-row-shake' : ''}`}
                >
                  {Array.from({ length: activeWordLength }).map((__, colIdx) => {
                    const letter = rowWord[colIdx] || '';
                    const status: TileStatus = rowEval
                      ? rowEval[colIdx]
                      : letter
                      ? 'tbd'
                      : 'empty';

                    let bgStyle: string | undefined;
                    let borderStyle: string | undefined;
                    let textStyle: string | undefined;
                    let animClass = '';

                    if (status === 'empty') {
                      bgStyle = 'var(--bg-sidebar)';
                      borderStyle = 'var(--border-subtle)';
                      textStyle = 'var(--text-primary)';
                    } else if (status === 'tbd') {
                      bgStyle = 'var(--bg-elevated)';
                      borderStyle = 'var(--text-secondary)';
                      textStyle = 'var(--text-primary)';
                      animClass = 'animate-tile-pop';
                    } else if (status === 'correct') {
                      bgStyle = theme.correctHex;
                      borderStyle = theme.correctHex;
                      textStyle = getContrastTextHex(theme.correctHex);
                      animClass = 'animate-tile-flip';
                    } else if (status === 'present') {
                      bgStyle = theme.presentHex;
                      borderStyle = theme.presentHex;
                      textStyle = getContrastTextHex(theme.presentHex);
                      animClass = 'animate-tile-flip';
                    } else {
                      bgStyle = theme.absentHex;
                      borderStyle = theme.absentHex;
                      textStyle = getContrastTextHex(theme.absentHex);
                      animClass = 'animate-tile-flip';
                    }

                    return (
                      <div
                        key={colIdx}
                        className={isWinningRow ? 'animate-win-wave' : ''}
                        style={
                          isWinningRow
                            ? { animationDelay: `${360 + colIdx * 75}ms` }
                            : undefined
                        }
                      >
                        <div
                          style={{
                            backgroundColor: bgStyle,
                            borderColor: borderStyle,
                            color: textStyle,
                            ...(isSubmitted
                              ? { animationDelay: `${colIdx * 75}ms` }
                              : {}),
                          }}
                          aria-label={
                            letter
                              ? `${letter}, ${status}`
                              : `Row ${rowIdx + 1} column ${colIdx + 1} empty`
                          }
                          className={`${tileSizeClass} rounded-md border-2 flex items-center justify-center font-mono font-bold uppercase transition-colors ${animClass}`}
                        >
                          {letter}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* On-Screen QWERTY Keyboard */}
          <div
            className="w-full max-w-[500px] mt-5 space-y-1.5 select-none"
            role="group"
            aria-label="On-screen Keyboard"
          >
            {keyboardRows.map((row, rIdx) => (
              <div
                key={rIdx}
                className="flex items-center justify-center gap-1 sm:gap-1.5"
              >
                {row.map((key) => {
                  const isAction = key === 'ENTER' || key === 'BACKSPACE';
                  const keyStatus = keyboardStates[key];
                  const isMarkedNote =
                    !isAction && !keyStatus && markedAbsentKeys.has(key);

                  let keyStyle: Record<string, string> = {
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  };

                  if (keyStatus === 'correct') {
                    keyStyle = {
                      backgroundColor: theme.correctHex,
                      borderColor: theme.correctHex,
                      color: getContrastTextHex(theme.correctHex),
                    };
                  } else if (keyStatus === 'present') {
                    keyStyle = {
                      backgroundColor: theme.presentHex,
                      borderColor: theme.presentHex,
                      color: getContrastTextHex(theme.presentHex),
                    };
                  } else if (keyStatus === 'absent') {
                    keyStyle = {
                      backgroundColor: 'var(--bg-sidebar)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    };
                  } else if (isMarkedNote) {
                    keyStyle = {
                      backgroundColor: 'var(--bg-sidebar)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    };
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`kb-key-${key}`}
                      data-marked={isMarkedNote ? 'true' : undefined}
                      onClick={() => handleKeyInput(key)}
                      onContextMenu={(e) => {
                        if (isAction || keyStatus) return;
                        e.preventDefault();
                        setMarkedAbsentKeys((prev) => {
                          const next = new Set(prev);
                          if (next.has(key)) {
                            next.delete(key);
                          } else {
                            next.add(key);
                          }
                          return next;
                        });
                      }}
                      style={keyStyle}
                      title={
                        !isAction && !keyStatus
                          ? 'Right-click to mark/unmark X calculation note'
                          : undefined
                      }
                      aria-label={
                        key === 'BACKSPACE'
                          ? 'Backspace'
                          : isMarkedNote
                          ? `${key} (marked out)`
                          : key
                      }
                      className={`relative h-12 ${
                        isAction
                          ? 'px-2.5 sm:px-3.5 text-xs font-semibold min-w-[54px] sm:min-w-[66px]'
                          : 'flex-1 max-w-[44px] text-sm font-mono font-bold'
                      } rounded-md border flex items-center justify-center transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]`}
                    >
                      {key === 'BACKSPACE' ? (
                        <Delete className="w-4 h-4" />
                      ) : (
                        <>
                          <span
                            className={
                              isMarkedNote ? 'line-through opacity-55' : ''
                            }
                          >
                            {key}
                          </span>
                          {isMarkedNote && (
                            <span
                              aria-hidden="true"
                              className="absolute top-0.5 right-1 text-[9px] font-mono font-extrabold text-rose-400 leading-none pointer-events-none"
                            >
                              ×
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
            <p className="text-[11px] text-center text-[var(--text-muted)] pt-1">
              Tip: Right-click any unguessed key to toggle an × calculation note.
            </p>
          </div>
        </div>

        {/* Right Panel: Telemetry / Hints / Post-Game Report */}
        <aside className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-5">
          {/* Player Rank Header */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)] font-medium">
                <CountryFlag
                  code={profile.countryCode}
                  name={profile.countryName}
                  size="sm"
                />
                <ClubTagBadge tag={userClub?.tag} />
                <PlayerTag tagId={profile.equippedTag} />
                <span
                  className="truncate font-semibold"
                  style={getUsernameStyle(
                    profile.usernameColor,
                    profile.usernameFont
                  )}
                >
                  {profile.username}
                </span>
              </div>

              {activeGame.format === 'blitz' ? (
                <div className="flex items-baseline gap-2 mt-1">
                  <AnimatedNumber
                    value={profile.blitzElo}
                    className="font-mono tabular-nums font-bold text-3xl text-[var(--text-primary)]"
                  />
                  <span className="text-xs font-semibold text-amber-400">
                    Blitz Elo · Best {profile.blitzBestScore}
                  </span>
                </div>
              ) : isUnrated ? (
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-500/20 border border-slate-400/30 text-xs font-semibold text-[var(--text-secondary)]">
                    Unrated (Placement {profile.placementMatchesPlayed}/3)
                  </span>
                </div>
              ) : (
                <div className="flex items-baseline gap-2 mt-1">
                  <AnimatedNumber
                    value={profile.elo}
                    className="font-mono tabular-nums font-bold text-3xl text-[var(--text-primary)]"
                  />
                  <span className={`text-sm font-semibold ${league.colorClass}`}>
                    {league.tier}
                  </span>
                </div>
              )}
            </div>

            {activeGame.format === 'blitz' ? (
              <div className="w-11 h-11 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
                <Flame className="w-6 h-6" />
              </div>
            ) : (
              <RankEmblem elo={profile.elo} isUnrated={isUnrated} size="lg" />
            )}
          </div>

          {/* Blitz HUD vs Standard Telemetry */}
          {activeGame.format === 'blitz' ? (
            <div className="space-y-4" data-testid="blitz-hud">
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-[var(--bg-sidebar)]">
                  <div className="text-[var(--text-secondary)]">Time Left</div>
                  <div
                    data-testid="blitz-timer"
                    className={`font-mono tabular-nums font-bold text-lg mt-0.5 ${
                      activeGame.blitzSecondsLeft <= 20
                        ? 'text-rose-400'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {formatClock(activeGame.blitzSecondsLeft)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-sidebar)]">
                  <div className="text-[var(--text-secondary)]">Solved</div>
                  <div
                    data-testid="blitz-score"
                    className="font-mono tabular-nums font-bold text-lg text-[var(--text-primary)] mt-0.5"
                  >
                    {activeGame.blitzScore}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--bg-sidebar)]">
                  <div className="text-[var(--text-secondary)]">Lives</div>
                  <div
                    data-testid="blitz-lives"
                    className="flex items-center gap-1 mt-1.5"
                    aria-label={`${activeGame.blitzLives} of ${BLITZ_MAX_LIVES} lives remaining`}
                  >
                    {Array.from({ length: BLITZ_MAX_LIVES }).map((_, i) => (
                      <Heart
                        key={i}
                        className={`w-4 h-4 ${
                          i < activeGame.blitzLives
                            ? 'text-rose-500 fill-rose-500'
                            : 'text-[var(--text-muted)]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {!activeGame.blitzActive && !blitzSummary && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateActiveGame({ ...activeGame, blitzActive: true })
                  }
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                  className="w-full py-2.5 px-4 rounded-lg font-semibold text-xs inline-flex items-center justify-center gap-2 hover:opacity-90"
                >
                  <Zap className="w-4 h-4" />
                  <span>Start 3:00 Word Blitz</span>
                </button>
              )}

              {blitzSummary ? (
                <div
                  data-testid="blitz-summary"
                  className="pt-3 border-t border-[var(--border-subtle)] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-base text-[var(--text-primary)]">
                      Blitz Run Complete
                    </span>
                    <span
                      className={`font-mono tabular-nums text-xs font-bold ${
                        blitzSummary.eloDelta >= 0
                          ? 'text-emerald-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {blitzSummary.eloBefore} →{' '}
                      <AnimatedNumber
                        from={blitzSummary.eloBefore}
                        value={blitzSummary.eloAfter}
                      />{' '}
                      (
                      {blitzSummary.eloDelta >= 0
                        ? `+${blitzSummary.eloDelta}`
                        : blitzSummary.eloDelta}
                      )
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-3 rounded-lg bg-[var(--bg-sidebar)]">
                      <div className="text-[var(--text-secondary)]">Words Solved</div>
                      <div className="font-mono tabular-nums font-bold text-xl text-[var(--text-primary)] mt-0.5">
                        {blitzSummary.score}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-[var(--bg-sidebar)]">
                      <div className="text-[var(--text-secondary)]">Personal Best</div>
                      <div className="font-mono tabular-nums font-bold text-xl text-[var(--accent)] mt-0.5">
                        {profile.blitzBestScore}
                        {blitzSummary.isNewBest && ' (New!)'}
                      </div>
                    </div>
                  </div>

                  {blitzSummary.wordsLog.length > 0 && (
                    <div className="max-h-32 overflow-y-auto space-y-1 text-xs">
                      {blitzSummary.wordsLog.map((item, idx) => {
                        const wordMaxTries = getMaxGuessesForLength(
                          item.word.length
                        );
                        return (
                          <div
                            key={idx}
                            className="flex items-center justify-between py-1 border-b border-[var(--border-subtle)] last:border-b-0"
                          >
                            <span className="font-mono font-bold text-[var(--text-primary)]">
                              {item.word}
                            </span>
                            <span
                              className={item.won ? 'text-emerald-400' : 'text-rose-400'}
                            >
                              {item.won
                                ? `${item.guessesUsed}/${wordMaxTries}`
                                : 'Missed'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      launchNewSession({
                        format: 'blitz',
                        rated: activeGame.rated,
                        lengthPref: 'random',
                        hardMode: false,
                        tournamentId: activeGame.tournamentId,
                        tournamentTitle: activeGame.tournamentTitle,
                      })
                    }
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                    className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Blitz Again</span>
                  </button>
                </div>
              ) : (
                <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Solve as many random 5–7 letter words back-to-back as possible in 3 minutes (6 tries for 5–6L, 7 tries for 7L). Running out of guesses or skipping costs 1 life.
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Ranked Shot Clock */}
              {activeGame.rated && (
                <div className="flex items-center justify-between p-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                    <span>Ranked Shot Clock</span>
                  </div>
                  <span
                    data-testid="ranked-shot-clock"
                    className={`font-mono tabular-nums font-bold text-base ${
                      activeGame.rankedSecondsLeft <= 15
                        ? 'text-rose-400'
                        : activeGame.rankedSecondsLeft <= 30
                        ? 'text-amber-400'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {formatClock(activeGame.rankedSecondsLeft)}
                  </span>
                </div>
              )}

              {/* Placement Calibration OR Match Info */}
              {activeGame.rated && isUnrated ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">
                      Placement Calibration
                    </span>
                    <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                      {profile.placementMatchesPlayed} / 3 Completed
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((idx) => {
                      const done = idx < profile.placementMatchesPlayed;
                      const won = profile.placementResults[idx];
                      const active = idx === profile.placementMatchesPlayed;
                      return (
                        <div
                          key={idx}
                          style={active ? { borderColor: 'var(--accent)' } : undefined}
                          className={`py-2 px-2 rounded-lg text-center border text-xs ${
                            done
                              ? won
                                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-400'
                                : 'bg-rose-500/15 border-rose-500/50 text-rose-400'
                              : active
                              ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                              : 'bg-[var(--bg-sidebar)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                          }`}
                        >
                          <div className="font-semibold">Match {idx + 1}</div>
                          <div className="text-[11px] opacity-80">
                            {PLACEMENT_LABELS[idx]}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[var(--bg-sidebar)]">
                    <div className="text-[var(--text-secondary)]">Word Difficulty</div>
                    <div className="font-mono tabular-nums font-bold text-base text-[var(--text-primary)] mt-0.5 capitalize">
                      {activeGame.rated ? `~${activeGame.targetRating}` : 'Casual'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--bg-sidebar)]">
                    <div className="text-[var(--text-secondary)]">Win Streak</div>
                    <div className="font-mono tabular-nums font-bold text-base text-[var(--text-primary)] mt-0.5">
                      {profile.currentStreak}
                    </div>
                  </div>
                </div>
              )}

              {/* Progressive 4-Tier Hints (Unrated Casual Standard Only) vs Rated Lock */}
              {!isGameOver && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-2.5">
                  {activeGame.rated ? (
                    <div
                      data-testid="hints-locked-notice"
                      className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Hints disabled in Rated games</span>
                      </span>
                      <span className="font-mono text-[10px] uppercase">Fair Play</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                          <span>Casual Hints ({activeGame.hintsUsed}/{MAX_CASUAL_HINTS})</span>
                        </span>
                        <button
                          type="button"
                          data-testid="use-hint-btn"
                          disabled={activeGame.hintsUsed >= MAX_CASUAL_HINTS}
                          onClick={handleRequestHint}
                          style={
                            activeGame.hintsUsed < MAX_CASUAL_HINTS
                              ? {
                                  backgroundColor: 'var(--accent)',
                                  color: 'var(--accent-text)',
                                }
                              : undefined
                          }
                          className="px-2.5 py-1 rounded-md text-xs font-semibold disabled:opacity-40 disabled:bg-[var(--bg-elevated)] disabled:text-[var(--text-muted)] hover:opacity-90"
                        >
                          {activeGame.hintsUsed >= MAX_CASUAL_HINTS
                            ? 'All Hints Used'
                            : `Reveal Hint ${activeGame.hintsUsed + 1}`}
                        </button>
                      </div>

                      {activeGame.hintMessages.length > 0 && (
                        <div className="space-y-1.5 pt-1" data-testid="casual-hints-list">
                          {activeGame.hintMessages.map((msg, i) => (
                            <div
                              key={i}
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] leading-relaxed"
                            >
                              {msg}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Post-Game Report OR Intermediate Challenge Round Summary OR Live Rules Guide */}
              {isRoundCompletePendingNext && challengeRoundResults.length > 0 ? (
                <div
                  data-testid="challenge-round-complete"
                  className="pt-4 border-t border-[var(--border-subtle)] space-y-4"
                >
                  {(() => {
                    const lastRes =
                      challengeRoundResults[challengeRoundResults.length - 1];
                    return (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-sm font-bold ${
                              lastRes.won ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            Round {challengeRoundIndex + 1}/{challengeTotalRounds}{' '}
                            {lastRes.won
                              ? `Solved (${lastRes.guessesUsed}/${activeMaxGuesses})`
                              : lastRes.resigned
                              ? 'Gave Up'
                              : 'Missed'}
                          </span>
                          <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                            Unrated
                          </span>
                        </div>

                        <div className="p-3 rounded-lg bg-[var(--bg-sidebar)] flex items-center justify-between">
                          <div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              Round {challengeRoundIndex + 1} Word
                            </div>
                            <div className="font-mono font-bold text-lg tracking-wider text-[var(--text-primary)]">
                              {lastRes.word}
                            </div>
                          </div>
                          <div className="text-right text-[11px] text-[var(--text-secondary)]">
                            Next round word stays hidden
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid="next-challenge-round-btn"
                          onClick={handleAdvanceChallengeRound}
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-text)',
                          }}
                          className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>
                            Next Round ({challengeRoundIndex + 2}/{challengeTotalRounds})
                          </span>
                        </button>
                      </>
                    );
                  })()}
                </div>
              ) : completedMatch && matchReview ? (
                <div
                  data-testid="round-summary"
                  className="pt-4 border-t border-[var(--border-subtle)] space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span
                      className={`text-sm font-bold ${
                        completedMatch.won ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {completedMatch.timedOut
                        ? 'Timed Out'
                        : completedMatch.resigned
                        ? 'Gave Up'
                        : completedMatch.won
                        ? `Solved in ${completedMatch.guesses.length}/${
                            completedMatch.maxGuesses ||
                            getMaxGuessesForLength(
                              completedMatch.wordLength || activeWordLength
                            )
                          }`
                        : 'Out of Guesses'}
                    </span>

                    {completedMatch.mode === 'ranked' &&
                      !completedMatch.isPlacement && (
                        <span
                          className={`inline-flex items-center gap-1 font-mono tabular-nums text-xs font-bold ${
                            completedMatch.eloDelta >= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {completedMatch.eloDelta >= 0 ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5" />
                          )}
                          {completedMatch.eloBefore} →{' '}
                          <AnimatedNumber
                            from={completedMatch.eloBefore}
                            value={completedMatch.eloAfter}
                          />{' '}
                          (
                          {completedMatch.eloDelta >= 0
                            ? `+${completedMatch.eloDelta}`
                            : completedMatch.eloDelta}
                          )
                        </span>
                      )}
                  </div>

                  {completedMatch.hintsUsed && completedMatch.hintsUsed > 0 ? (
                    <div
                      data-testid="assisted-match-badge"
                      className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-xs text-amber-300 inline-flex items-center gap-1.5 font-semibold"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        Assisted ({completedMatch.hintsUsed} Hint
                        {completedMatch.hintsUsed > 1 ? 's' : ''})
                      </span>
                    </div>
                  ) : null}

                  {completedMatch.forcedMateBonus && (
                    <div
                      data-testid="deduction-lock-badge"
                      className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-300 flex items-center justify-between gap-2"
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                        Deduction Lock Bonus
                      </span>
                      <span className="font-mono font-bold text-emerald-400">+3 Elo</span>
                    </div>
                  )}

                  {completedMatch.tabSwitchCount &&
                  completedMatch.tabSwitchCount > 0 ? (
                    <div className="px-3 py-2 rounded-lg bg-amber-950/40 border border-amber-700/50 text-[11px] text-amber-200 flex items-center gap-2">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>
                        Fair Play Flag: {completedMatch.tabSwitchCount} tab switch
                        {completedMatch.tabSwitchCount > 1 ? 'es' : ''} recorded
                      </span>
                    </div>
                  ) : null}

                  {/* Placement Match 3 Animated Starting Elo Reveal */}
                  {completedMatch.isPlacement &&
                    completedMatch.placementStep === 3 && (
                      <div
                        data-testid="placement-elo-reveal"
                        className="animate-elo-reveal p-3.5 rounded-lg border text-center space-y-1"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--accent)',
                        }}
                      >
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Placements Complete · Starting Elo Revealed</span>
                        </div>
                        <div className="flex items-center justify-center gap-2">
                          <RankEmblem elo={completedMatch.eloAfter} size="md" />
                          <AnimatedNumber
                            from={800}
                            value={completedMatch.eloAfter}
                            durationMs={850}
                            className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)]"
                          />
                          <span
                            className={`text-sm font-semibold ${
                              getLeagueTier(completedMatch.eloAfter).colorClass
                            }`}
                          >
                            {getLeagueTier(completedMatch.eloAfter).tier}
                          </span>
                        </div>
                      </div>
                    )}

                  {/* Secret Word & Overall CAPS Accuracy */}
                  <div className="p-3 rounded-lg bg-[var(--bg-sidebar)] flex items-center justify-between">
                    <div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        Secret Word
                      </div>
                      <div className="font-mono font-bold text-lg tracking-wider text-[var(--text-primary)]">
                        {completedMatch.secretWord}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        CAPS Accuracy
                      </div>
                      <div
                        data-testid="match-accuracy"
                        className="font-mono tabular-nums font-bold text-lg text-[var(--text-primary)]"
                      >
                        {matchReview.overallAccuracy}%
                      </div>
                    </div>
                  </div>

                  {/* Per-Move Classification Preview */}
                  {matchReview.moves.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        Game Review
                      </div>
                      <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                        {matchReview.moves.map((m) => {
                          const meta = getMoveRatingMeta(m.rating);
                          return (
                            <div
                              key={m.row}
                              className="flex items-center justify-between gap-2 text-xs py-1 border-b border-[var(--border-subtle)] last:border-b-0"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                                  {m.row}.
                                </span>
                                <span className="font-mono font-bold text-[var(--text-primary)]">
                                  {m.guess}
                                </span>
                                <MoveBadge rating={m.rating} compact />
                              </div>
                              <span
                                style={{ color: meta.color }}
                                className="font-mono tabular-nums font-bold text-[11px] whitespace-nowrap"
                              >
                                {m.accuracy}%
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Friend Challenge Comparison Card (including multi-round custom series summary) */}
                  {completedMatch.challengeCode && (
                    <div
                      data-testid="challenge-comparison-card"
                      className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                          <Users
                            className="w-3.5 h-3.5"
                            style={{ color: 'var(--accent)' }}
                          />
                          <span>
                            {challengeRoundResults.length > 1
                              ? `Challenge Series (${challengeRoundResults.filter((r) => r.won).length}/${challengeRoundResults.length} Solved)`
                              : 'Friend Challenge Card'}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-[var(--accent)]">
                          {completedMatch.challengeCode}
                        </span>
                      </div>

                      {challengeRoundResults.length > 1 && (
                        <div
                          data-testid="challenge-series-results"
                          className="space-y-1 text-xs"
                        >
                          {challengeRoundResults.map((rr, rIdx) => (
                            <div
                              key={rIdx}
                              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)]"
                            >
                              <span className="font-mono font-bold text-[var(--text-primary)]">
                                {rIdx + 1}. {rr.word}
                              </span>
                              <span
                                className={`font-mono font-semibold ${
                                  rr.won ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {rr.resigned
                                  ? 'Gave Up'
                                  : rr.won
                                  ? `${rr.guessesUsed}/${activeMaxGuesses}`
                                  : `X/${activeMaxGuesses}`}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 rounded-lg bg-[var(--bg-surface)]">
                          <div className="text-[10px] text-[var(--text-secondary)]">
                            Guesses
                          </div>
                          <div className="font-mono tabular-nums font-bold text-sm text-[var(--text-primary)]">
                            {completedMatch.resigned
                              ? 'Gave Up'
                              : completedMatch.won
                              ? `${completedMatch.guesses.length}/${
                                  completedMatch.maxGuesses ||
                                  getMaxGuessesForLength(
                                    completedMatch.wordLength || activeWordLength
                                  )
                                }`
                              : `X/${
                                  completedMatch.maxGuesses ||
                                  getMaxGuessesForLength(
                                    completedMatch.wordLength || activeWordLength
                                  )
                                }`}
                          </div>
                        </div>
                        <div className="p-2 rounded-lg bg-[var(--bg-surface)]">
                          <div className="text-[10px] text-[var(--text-secondary)]">
                            Time Taken
                          </div>
                          <div className="font-mono tabular-nums font-bold text-sm text-[var(--text-primary)]">
                            {formatDurationClock(completedMatch.durationMs)}
                          </div>
                        </div>
                        <div className="p-2 rounded-lg bg-[var(--bg-surface)]">
                          <div className="text-[10px] text-[var(--text-secondary)]">
                            CAPS Accuracy
                          </div>
                          <div className="font-mono tabular-nums font-bold text-sm text-[var(--text-primary)]">
                            {matchReview.overallAccuracy}%
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                        <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                          Compare with Friend&apos;s Score (Optional)
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="text"
                            maxLength={16}
                            value={friendCompName}
                            onChange={(e) => setFriendCompName(e.target.value)}
                            placeholder="Friend name"
                            className="px-2 py-1 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          />
                          <input
                            type="text"
                            maxLength={2}
                            value={friendCompGuesses}
                            onChange={(e) => setFriendCompGuesses(e.target.value)}
                            placeholder="Guesses (1-7 or X)"
                            className="px-2 py-1 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          />
                          <input
                            type="text"
                            maxLength={6}
                            value={friendCompTime}
                            onChange={(e) => setFriendCompTime(e.target.value)}
                            placeholder="Time (e.g. 1:12)"
                            className="px-2 py-1 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          />
                          <input
                            type="text"
                            maxLength={3}
                            value={friendCompAccuracy}
                            onChange={(e) => setFriendCompAccuracy(e.target.value)}
                            placeholder="Accuracy % (e.g. 88)"
                            className="px-2 py-1 rounded bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid="copy-challenge-result-btn"
                        onClick={() => {
                          const parsedGuesses =
                            friendCompGuesses.trim().toUpperCase() === 'X'
                              ? 0
                              : Number(friendCompGuesses) >= 1 &&
                                Number(friendCompGuesses) <= 7
                              ? Number(friendCompGuesses)
                              : null;
                          const parsedAcc =
                            friendCompAccuracy.trim() !== '' &&
                            !Number.isNaN(Number(friendCompAccuracy))
                              ? Number(friendCompAccuracy)
                              : null;
                          const text = formatChallengeComparisonText({
                            challengeCode: completedMatch.challengeCode!,
                            wordLength:
                              completedMatch.wordLength || activeWordLength,
                            won: completedMatch.won,
                            resigned: completedMatch.resigned,
                            guessesUsed: completedMatch.guesses.length,
                            durationMs: completedMatch.durationMs,
                            accuracyPct: matchReview.overallAccuracy,
                            friendLabel: friendCompName,
                            friendGuesses: parsedGuesses,
                            friendTime: friendCompTime,
                            friendAccuracy: parsedAcc,
                          });
                          if (navigator.clipboard?.writeText) {
                            navigator.clipboard.writeText(text).catch(() => {});
                          }
                          setCopiedChallengeSummary(true);
                          window.setTimeout(
                            () => setCopiedChallengeSummary(false),
                            1800
                          );
                        }}
                        className="w-full py-1.5 px-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] flex items-center justify-center gap-1.5 hover:opacity-90"
                      >
                        {copiedChallengeSummary ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Copied Challenge Summary!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Seed &amp; Score Comparison</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Post-Game Actions */}
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => onOpenFullAnalysis(completedMatch)}
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-text)',
                      }}
                      className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-opacity hover:opacity-90 whitespace-nowrap"
                    >
                      <Cpu className="w-4 h-4" />
                      <span>Full Game Analysis</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (activeGame.format === 'challenge') {
                          const fresh = generateChallengeCode(
                            activeGame.wordLength
                          );
                          launchNewSession({
                            format: 'challenge',
                            rated: false,
                            lengthPref: activeGame.wordLength,
                            hardMode: activeGame.hardMode,
                            overrideWord: fresh.wordEntry,
                            challengeCode: fresh.code,
                          });
                          return;
                        }
                        launchNewSession({
                          format: activeGame.format,
                          rated: activeGame.rated,
                          lengthPref: activeGame.lengthPref,
                          hardMode: activeGame.hardMode,
                          tournamentId: activeGame.tournamentId,
                          tournamentTitle: activeGame.tournamentTitle,
                        });
                      }}
                      className="w-full py-2 px-4 rounded-lg bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-subtle)] text-[var(--text-primary)] font-semibold text-xs flex items-center justify-center gap-2 transition-opacity whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {activeGame.format === 'challenge'
                          ? 'New Challenge Seed'
                          : 'Play Next Match'}
                      </span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleCopyShareResult}
                        className="py-2 px-3 rounded-lg bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-medium flex items-center justify-center gap-1.5 transition-opacity whitespace-nowrap"
                      >
                        {copiedShare ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Share Result</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onShareMatchToCommunity(completedMatch)}
                        className="py-2 px-3 rounded-lg bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-medium flex items-center justify-center gap-1.5 transition-opacity whitespace-nowrap"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Post to Community</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onAnalyzeMatchInLearn(completedMatch.id)}
                      className="w-full py-2 px-3 rounded-lg bg-[var(--bg-sidebar)] hover:opacity-90 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Open Coach Deep Dive</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3 text-xs text-[var(--text-secondary)]">
                  <div className="font-semibold text-[var(--text-primary)]">
                    Scoring &amp; Fair Play Rules
                  </div>
                  <ul className="space-y-1.5 leading-relaxed">
                    <li>· Complete 3 placements to reveal your initial Elo.</li>
                    <li>· Deduction Lock (narrowing to 1 solution early) awards +3 Elo.</li>
                    <li>· Rated games enforce a 2:00 Shot Clock &amp; tab monitor.</li>
                    <li>· Progress stays saved if you browse other tabs.</li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => setShowGiveUpConfirm(true)}
                    className="w-full py-2 px-3 rounded-lg bg-[var(--bg-elevated)] hover:border-rose-500/50 border border-[var(--border-subtle)] text-rose-400 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Give Up</span>
                  </button>
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {/* Give Up Confirmation Modal */}
      {showGiveUpConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="give-up-dialog-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-400">
              <Flag className="w-5 h-5" />
              <h2
                id="give-up-dialog-title"
                className="font-display font-bold text-lg text-[var(--text-primary)]"
              >
                {activeGame.format === 'blitz' ? 'Skip Word?' : 'Give Up Match?'}
              </h2>
            </div>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {activeGame.format === 'blitz'
                ? 'Skipping this word costs 1 Blitz life and reveals the answer.'
                : `Are you sure you want to give up? This counts as a loss${
                    activeGame.rated ? ' and deducts Ranked Elo' : ''
                  }.`}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowGiveUpConfirm(false)}
                className="px-4 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)]"
              >
                Keep Playing
              </button>
              <button
                type="button"
                onClick={handleConfirmGiveUp}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
              >
                {activeGame.format === 'blitz' ? 'Skip (-1 Life)' : 'Confirm Give Up'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* How to Play Modal */}
      {showHelp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-to-play-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2
                id="how-to-play-title"
                className="font-display font-bold text-xl text-[var(--text-primary)]"
              >
                How to Play Werdull
              </h2>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                aria-label="Close How to Play"
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              Guess the secret 5 or 6-letter word in 6 tries, or a 7-letter word in 7 tries. Each guess
              must be a valid word.
            </p>

            <div className="space-y-2.5 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-3">
                <span
                  style={{
                    backgroundColor: theme.correctHex,
                    color: getContrastTextHex(theme.correctHex),
                  }}
                  className="w-8 h-8 rounded font-mono font-bold flex items-center justify-center shrink-0"
                >
                  C
                </span>
                <span>Exact match: Letter is in the word and in the right spot.</span>
              </div>
              <div className="flex items-center gap-3">
                <span
                  style={{
                    backgroundColor: theme.presentHex,
                    color: getContrastTextHex(theme.presentHex),
                  }}
                  className="w-8 h-8 rounded font-mono font-bold flex items-center justify-center shrink-0"
                >
                  R
                </span>
                <span>Partial match: Letter is in the word, in a different spot.</span>
              </div>
              <div className="flex items-center gap-3">
                <span
                  style={{
                    backgroundColor: theme.absentHex,
                    color: getContrastTextHex(theme.absentHex),
                  }}
                  className="w-8 h-8 rounded font-mono font-bold flex items-center justify-center shrink-0"
                >
                  Z
                </span>
                <span>Absent: Letter is not in the word in any spot.</span>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] space-y-1">
              <div className="font-semibold text-[var(--text-primary)]">
                Ranked, Blitz &amp; CAPS Review
              </div>
              <p>
                Complete 3 placements to reveal your Ranked Elo. Try Word Blitz
                (3-minute survival with 3 lives), race AI Bots, or click Full Game
                Analysis after any match for candidate-elimination diagnostics.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
