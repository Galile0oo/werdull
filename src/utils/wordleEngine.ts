import {
  ALL_ANSWER_WORDS,
  EASY_WORDS,
  GRANDMASTER_WORDS,
  HARD_WORDS,
  MEDIUM_WORDS,
  getAnswerPoolByLength,
  getValidGuessSetByLength,
} from '../data/words';
import {
  AchievementDefinition,
  AchievementId,
  GameMode,
  LeagueTier,
  LengthPreference,
  MatchRecord,
  PlayerProfile,
  TileStatus,
  WordEntry,
  WordLength,
} from '../types/game';

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  // Official Rating Titles
  {
    id: 'CM',
    category: 'rating',
    tag: 'CM',
    name: 'Candidate Master',
    description: 'Complete placements and reach 1600+ Ranked Elo.',
    colorBg: '#0EA5E9',
    colorText: '#FFFFFF',
    targetProgress: 1600,
  },
  {
    id: 'FM',
    category: 'rating',
    tag: 'FM',
    name: 'FIDE Word Master',
    description: 'Complete placements and reach 1800+ Ranked Elo.',
    colorBg: '#14B8A6',
    colorText: '#0F172A',
    targetProgress: 1800,
  },
  {
    id: 'IM',
    category: 'rating',
    tag: 'IM',
    name: 'International Master',
    description: 'Complete placements and reach 2000+ Ranked Elo.',
    colorBg: '#EA580C',
    colorText: '#FFFFFF',
    targetProgress: 2000,
  },
  {
    id: 'GM',
    category: 'rating',
    tag: 'GM',
    name: 'Grandmaster',
    description: 'Complete placements and reach 2200+ Ranked Elo.',
    colorBg: '#9333EA',
    colorText: '#FDE047',
    targetProgress: 2200,
  },
  {
    id: 'SGM',
    category: 'rating',
    tag: 'SGM',
    name: 'Super Grandmaster',
    description: 'Join the elite 2400+ Elo word mastery tier.',
    colorBg: '#F59E0B',
    colorText: '#161512',
    targetProgress: 2400,
  },

  // Hardcore Milestone Flair Titles
  {
    id: 'TOP_100',
    category: 'milestone',
    tag: 'TOP 100',
    name: 'Global Top 100',
    description: 'Reach Top 100 Global Rating (1950+ Elo after placements).',
    colorBg: '#DC2626',
    colorText: '#FFFFFF',
    targetProgress: 1950,
  },
  {
    id: 'TOP_500',
    category: 'milestone',
    tag: 'TOP 500',
    name: 'Global Top 500',
    description: 'Reach Top 500 Global Rating (1650+ Elo after placements).',
    colorBg: '#0284C7',
    colorText: '#FFFFFF',
    targetProgress: 1650,
  },
  {
    id: 'CLUB_500',
    category: 'milestone',
    tag: '500 CLUB',
    name: 'Centurion x5',
    description: 'Win 500 Ranked matches in the Werdull Arena.',
    colorBg: '#D97706',
    colorText: '#FFFFFF',
    targetProgress: 500,
  },
  {
    id: 'WINS_1000',
    category: 'milestone',
    tag: '1000 WINS',
    name: 'Millennium Tactician',
    description: 'Win 1,000 total matches across Ranked, Casual, and Bots.',
    colorBg: '#7C3AED',
    colorText: '#FFFFFF',
    targetProgress: 1000,
  },
  {
    id: 'SNIPER',
    category: 'milestone',
    tag: 'SNIPER',
    name: 'Master Sniper',
    description: 'Solve an 1800+ Elo word in 2 guesses or fewer.',
    colorBg: '#E11D48',
    colorText: '#FFFFFF',
    targetProgress: 1,
  },
  {
    id: 'HEPTAD',
    category: 'milestone',
    tag: 'HEPTAD',
    name: 'Heptad Specialist',
    description: 'Win 50 Ranked 7-letter matches.',
    colorBg: '#0D9488',
    colorText: '#FFFFFF',
    targetProgress: 50,
  },
  {
    id: 'BLITZ_DEMON',
    category: 'milestone',
    tag: 'BLITZ DEMON',
    name: 'Blitz Demon',
    description: 'Reach 2000+ Blitz Elo in 3-minute survival rush.',
    colorBg: '#F97316',
    colorText: '#161512',
    targetProgress: 2000,
  },
  {
    id: 'UNSTOPPABLE',
    category: 'milestone',
    tag: 'UNSTOPPABLE',
    name: 'Unstoppable Force',
    description: 'Achieve a 25-game Ranked win streak without a single loss.',
    colorBg: '#059669',
    colorText: '#FFFFFF',
    targetProgress: 25,
  },
  {
    id: 'PURIST',
    category: 'milestone',
    tag: 'PURIST',
    name: 'Hard Mode Purist',
    description: 'Win 100 Ranked matches with Hard Mode enabled.',
    colorBg: '#4F46E5',
    colorText: '#FFFFFF',
    targetProgress: 100,
  },
];

export function getAchievementDefinition(id: AchievementId): AchievementDefinition {
  return (
    ACHIEVEMENT_DEFINITIONS.find((a) => a.id === id) || ACHIEVEMENT_DEFINITIONS[0]
  );
}

export function evaluateAchievements(
  profile: PlayerProfile,
  latestMatch?: MatchRecord
): AchievementId[] {
  const unlocked = new Set<AchievementId>(profile.unlockedAchievements);
  const placed = profile.placementMatchesPlayed >= 3;

  if (placed && profile.peakElo >= 1600) unlocked.add('CM');
  if (placed && profile.peakElo >= 1800) unlocked.add('FM');
  if (placed && profile.peakElo >= 2000) unlocked.add('IM');
  if (placed && profile.peakElo >= 2200) unlocked.add('GM');
  if (placed && profile.peakElo >= 2400) unlocked.add('SGM');

  if (placed && profile.peakElo >= 1650) unlocked.add('TOP_500');
  if (placed && profile.peakElo >= 1950) unlocked.add('TOP_100');
  if (profile.rankedWins >= 500) unlocked.add('CLUB_500');
  if (profile.gamesWon >= 1000) unlocked.add('WINS_1000');

  if (
    latestMatch &&
    latestMatch.won &&
    !latestMatch.resigned &&
    latestMatch.guesses.length <= 2 &&
    latestMatch.wordRating >= 1800
  ) {
    unlocked.add('SNIPER');
  }

  if (profile.heptadRankedWins >= 50) unlocked.add('HEPTAD');
  if (profile.blitzElo >= 2000) unlocked.add('BLITZ_DEMON');
  if (profile.bestRankedStreak >= 25) unlocked.add('UNSTOPPABLE');
  if (profile.hardModeRankedWins >= 100) unlocked.add('PURIST');

  return Array.from(unlocked);
}

export function isValidGuessWord(word: string, expectedLength?: WordLength): boolean {
  const upper = word.trim().toUpperCase();
  const len = (expectedLength || upper.length) as WordLength;
  if (len !== 5 && len !== 6 && len !== 7) return false;
  if (upper.length !== len) return false;
  if (!/^[A-Z]+$/.test(upper)) return false;
  return getValidGuessSetByLength(len).has(upper);
}

export function evaluateGuess(guessRaw: string, targetRaw: string): TileStatus[] {
  const guess = guessRaw.toUpperCase();
  const target = targetRaw.toUpperCase();
  const len = target.length;
  const result: TileStatus[] = Array(len).fill('absent');
  const remainingCounts: Record<string, number> = {};

  for (let i = 0; i < len; i++) {
    const tChar = target[i];
    if (guess[i] === tChar) {
      result[i] = 'correct';
    } else {
      remainingCounts[tChar] = (remainingCounts[tChar] || 0) + 1;
    }
  }

  for (let i = 0; i < len; i++) {
    if (result[i] === 'correct') continue;
    const gChar = guess[i];
    if (remainingCounts[gChar] && remainingCounts[gChar] > 0) {
      result[i] = 'present';
      remainingCounts[gChar] -= 1;
    }
  }

  return result;
}

export function getKeyboardStates(
  guesses: string[],
  evaluations: TileStatus[][]
): Record<string, TileStatus> {
  const priority: Record<TileStatus, number> = {
    empty: 0,
    tbd: 0,
    absent: 1,
    present: 2,
    correct: 3,
  };
  const states: Record<string, TileStatus> = {};

  guesses.forEach((guess, rowIdx) => {
    const rowEval = evaluations[rowIdx];
    if (!rowEval) return;
    for (let i = 0; i < guess.length; i++) {
      const ch = guess[i]?.toUpperCase();
      const status = rowEval[i];
      if (!ch || !status) continue;
      const prev = states[ch];
      if (!prev || priority[status] > priority[prev]) {
        states[ch] = status;
      }
    }
  });

  return states;
}

export function validateHardMode(
  guessRaw: string,
  priorGuesses: string[],
  priorEvaluations: TileStatus[][]
): string | null {
  const guess = guessRaw.toUpperCase();
  if (priorGuesses.length === 0) return null;

  const len = guess.length;
  const lastRowIdx = priorGuesses.length - 1;
  const lastGuess = priorGuesses[lastRowIdx].toUpperCase();
  const lastEval = priorEvaluations[lastRowIdx];

  for (let r = 0; r <= lastRowIdx; r++) {
    const g = priorGuesses[r].toUpperCase();
    const ev = priorEvaluations[r];
    for (let i = 0; i < len; i++) {
      if (ev[i] === 'correct' && guess[i] !== g[i]) {
        return `Position ${i + 1} must be ${g[i]}`;
      }
    }
  }

  const requiredCounts: Record<string, number> = {};
  for (let i = 0; i < len; i++) {
    if (lastEval[i] === 'correct' || lastEval[i] === 'present') {
      const ch = lastGuess[i];
      requiredCounts[ch] = (requiredCounts[ch] || 0) + 1;
    }
  }

  const guessCounts: Record<string, number> = {};
  for (const ch of guess) {
    guessCounts[ch] = (guessCounts[ch] || 0) + 1;
  }

  for (const [ch, minCount] of Object.entries(requiredCounts)) {
    if ((guessCounts[ch] || 0) < minCount) {
      return `Guess must include ${ch}`;
    }
  }

  return null;
}

export function getLeagueTier(
  elo: number,
  isUnrated: boolean = false
): {
  tier: LeagueTier;
  colorClass: string;
  accentHex: string;
  nextThreshold: number | null;
} {
  if (isUnrated) {
    return {
      tier: 'Unrated',
      colorClass: 'text-slate-400',
      accentHex: '#94A3B8',
      nextThreshold: null,
    };
  }
  if (elo >= 2200) {
    return {
      tier: 'Grandmaster',
      colorClass: 'text-purple-400',
      accentHex: '#A855F7',
      nextThreshold: null,
    };
  }
  if (elo >= 1900) {
    return {
      tier: 'Master',
      colorClass: 'text-rose-400',
      accentHex: '#F43F5E',
      nextThreshold: 2200,
    };
  }
  if (elo >= 1600) {
    return {
      tier: 'Diamond',
      colorClass: 'text-sky-400',
      accentHex: '#38BDF8',
      nextThreshold: 1900,
    };
  }
  if (elo >= 1400) {
    return {
      tier: 'Platinum',
      colorClass: 'text-teal-400',
      accentHex: '#2DD4BF',
      nextThreshold: 1600,
    };
  }
  if (elo >= 1200) {
    return {
      tier: 'Gold',
      colorClass: 'text-amber-400',
      accentHex: '#FBBF24',
      nextThreshold: 1400,
    };
  }
  if (elo >= 1000) {
    return {
      tier: 'Silver',
      colorClass: 'text-slate-300',
      accentHex: '#CBD5E1',
      nextThreshold: 1200,
    };
  }
  return {
    tier: 'Bronze',
    colorClass: 'text-amber-600',
    accentHex: '#CD7F32',
    nextThreshold: 1000,
  };
}

export interface EloCalculationInput {
  playerElo: number;
  wordRating: number;
  won: boolean;
  guessesUsed: number;
  isPlacement: boolean;
  placementIndex: number;
  forcedMateBonus?: boolean;
}

export const FORCED_MATE_ELO_BONUS = 3;

export function calculateEloDelta(input: EloCalculationInput): {
  eloDelta: number;
  eloAfter: number;
} {
  const {
    playerElo,
    wordRating,
    won,
    guessesUsed,
    isPlacement,
    placementIndex,
    forcedMateBonus = false,
  } = input;
  const expectedScore = 1 / (1 + Math.pow(10, (wordRating - playerElo) / 400));
  const mateExtra = won && forcedMateBonus ? FORCED_MATE_ELO_BONUS : 0;

  if (isPlacement) {
    const kPlacement = placementIndex === 0 ? 72 : placementIndex === 1 ? 64 : 56;
    if (!won) {
      const delta = Math.round(kPlacement * (0 - expectedScore) * 0.85);
      const after = Math.max(600, playerElo + delta);
      return { eloDelta: after - playerElo, eloAfter: after };
    }
    const efficiencyMultiplier: Record<number, number> = {
      1: 1.45,
      2: 1.35,
      3: 1.15,
      4: 1.0,
      5: 0.78,
      6: 0.55,
      7: 0.45,
    };
    const mult = efficiencyMultiplier[guessesUsed] ?? 1.0;
    const rawDelta = Math.round(kPlacement * (1 - expectedScore) * mult) + mateExtra;
    const delta = Math.max(12, rawDelta);
    const after = Math.min(1450, Math.max(600, playerElo + delta));
    return { eloDelta: after - playerElo, eloAfter: after };
  }

  const kFactor = 36;
  if (!won) {
    const rawLoss = Math.round(kFactor * (0 - expectedScore));
    const clampedLoss = Math.min(-6, rawLoss);
    const after = Math.max(400, playerElo + clampedLoss);
    return { eloDelta: after - playerElo, eloAfter: after };
  }

  const guessScale: Record<number, number> = {
    1: 1.6,
    2: 1.45,
    3: 1.2,
    4: 0.95,
    5: 0.65,
    6: 0.3,
    7: 0.25,
  };
  const scale = guessScale[guessesUsed] ?? 0.3;
  const rawGain = Math.round(kFactor * (1 - expectedScore) * scale);
  const minGain = guessesUsed >= 6 ? 2 : 5;
  const delta = Math.max(minGain, rawGain) + mateExtra;
  const after = playerElo + delta;
  return { eloDelta: delta, eloAfter: after };
}

export function getMaxGuessesForLength(length: WordLength | number): number {
  return length === 7 ? 7 : 6;
}

export function pickRandomWordLength(
  randomFn: () => number = Math.random
): WordLength {
  const lengths: WordLength[] = [5, 6, 7];
  const idx = Math.floor(randomFn() * lengths.length) % lengths.length;
  return lengths[idx] || 5;
}

export function resolveWordLength(
  preference: LengthPreference,
  playerElo: number,
  placementMatchesPlayed: number,
  randomFn: () => number = Math.random
): WordLength {
  if (preference === 'random') return pickRandomWordLength(randomFn);
  if (preference !== 'dynamic') return preference;
  if (placementMatchesPlayed < 3) return 5;
  if (playerElo < 1250) return 5;
  if (playerElo < 1600) return 6;
  return 7;
}

export function selectWordForPlayer(params: {
  mode: GameMode;
  playerElo: number;
  placementMatchesPlayed: number;
  wordLength?: LengthPreference;
  recentWords?: string[];
  randomFn?: () => number;
}): WordEntry {
  const {
    mode,
    playerElo,
    placementMatchesPlayed,
    wordLength = 5,
    recentWords = [],
    randomFn = Math.random,
  } = params;

  const targetLength =
    wordLength === 'random'
      ? pickRandomWordLength(randomFn)
      : mode === 'normal' && wordLength === 'dynamic'
      ? 5
      : resolveWordLength(wordLength, playerElo, placementMatchesPlayed, randomFn);

  let pool: WordEntry[];
  const lengthPool = getAnswerPoolByLength(targetLength);

  if (targetLength === 5) {
    if (mode === 'normal') {
      pool = [...EASY_WORDS, ...MEDIUM_WORDS];
    } else if (placementMatchesPlayed < 3) {
      if (placementMatchesPlayed === 0) pool = EASY_WORDS;
      else if (placementMatchesPlayed === 1) pool = MEDIUM_WORDS;
      else pool = HARD_WORDS;
    } else if (playerElo < 1050) {
      pool = EASY_WORDS;
    } else if (playerElo < 1450) {
      pool = MEDIUM_WORDS;
    } else if (playerElo < 1800) {
      pool = HARD_WORDS;
    } else {
      pool = GRANDMASTER_WORDS;
    }
  } else {
    if (mode === 'normal') {
      pool = lengthPool.filter((w) => w.tier === 'easy' || w.tier === 'medium');
    } else if (playerElo < 1100) {
      pool = lengthPool.filter((w) => w.tier === 'easy');
    } else if (playerElo < 1500) {
      pool = lengthPool.filter((w) => w.tier === 'medium' || w.tier === 'easy');
    } else if (playerElo < 1800) {
      pool = lengthPool.filter((w) => w.tier === 'hard' || w.tier === 'medium');
    } else {
      pool = lengthPool.filter((w) => w.tier === 'grandmaster' || w.tier === 'hard');
    }
    if (pool.length === 0) pool = lengthPool;
  }

  const recentSet = new Set(recentWords.map((w) => w.toUpperCase()));
  const freshPool = pool.filter((entry) => !recentSet.has(entry.word));
  const candidates = freshPool.length > 0 ? freshPool : pool;

  const idx = Math.floor(randomFn() * candidates.length) % candidates.length;
  return candidates[idx] || lengthPool[0] || ALL_ANSWER_WORDS[0];
}

export function buildShareGrid(evaluations: TileStatus[][]): string {
  return evaluations
    .map((row) =>
      row
        .map((cell) => {
          if (cell === 'correct') return '🟩';
          if (cell === 'present') return '🟨';
          return '⬛';
        })
        .join('')
    )
    .join('\n');
}

export function formatShareText(match: MatchRecord): string {
  const len = match.wordLength || match.secretWord.length || 5;
  const maxTries = match.maxGuesses || getMaxGuessesForLength(len);
  const score = match.resigned
    ? 'Gave Up'
    : match.won
    ? `${match.guesses.length}/${maxTries}`
    : `X/${maxTries}`;
  const modeLabel = match.mode === 'ranked' ? `Ranked ${len}L` : `Casual ${len}L`;
  const eloNote =
    match.mode === 'ranked' && !match.isPlacement
      ? ` (${match.eloDelta >= 0 ? `+${match.eloDelta}` : match.eloDelta} Elo${
          match.forcedMateBonus ? ' · Deduction Lock +3' : ''
        })`
      : match.isPlacement
      ? ` (Placement ${match.placementStep}/3)`
      : '';
  const hintNote =
    match.hintsUsed && match.hintsUsed > 0
      ? ` · Assisted (${match.hintsUsed} Hint${match.hintsUsed > 1 ? 's' : ''})`
      : '';
  const grid = match.evaluations.length > 0 ? `\n${buildShareGrid(match.evaluations)}` : '';
  return `Werdull ${modeLabel} ${score}${eloNote}${hintNote}${grid}`;
}
