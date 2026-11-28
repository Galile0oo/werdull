import {
  ALL_ANSWER_WORDS,
  VALID_GUESS_SET,
  VALID_GUESS_SET_6,
  VALID_GUESS_SET_7,
  getAnswerPoolByLength,
} from '../data/words';
import {
  MatchRecord,
  MatchReviewSummary,
  MoveRating,
  MoveReviewItem,
  TileStatus,
  WordLength,
} from '../types/game';
import { evaluateGuess } from './wordleEngine';

export const BOOK_OPENERS = new Set([
  // 5-letter
  'SLATE',
  'CRANE',
  'TRACE',
  'AUDIO',
  'ADIEU',
  'STARE',
  'ROATE',
  'SOARE',
  'ARISE',
  'RAISE',
  'IRATE',
  // 6-letter
  'SLATES',
  'CRANES',
  'STARES',
  'TRACED',
  'STREAM',
  'PLANET',
  'CASTLE',
  // 7-letter
  'LANTERN',
  'STARTER',
  'SLATERS',
  'CRATERS',
  'CHAPTER',
  'PAINTER',
  'PRINTER',
]);

const HIGH_VALUE_PROBES_BY_LEN: Record<WordLength, string[]> = {
  5: [
    'SLATE', 'CRANE', 'TRACE', 'STARE', 'ROATE', 'AUDIO', 'ADIEU', 'CHOMP', 'WIMPY',
    'BRISK', 'PLUMB', 'CLOUT', 'ROUND', 'SHIRT', 'LIGHT', 'MINTY', 'DWARF', 'VOUCH',
    'GHOST', 'PRISM',
  ],
  6: [
    'SLATES', 'STREAM', 'PLANET', 'CASTLE', 'ANCHOR', 'BRIDGE', 'SILVER', 'MARKET',
    'CIPHER', 'VECTOR', 'FALCON', 'ORCHID',
  ],
  7: [
    'LANTERN', 'SLATERS', 'CRATERS', 'CHAPTER', 'CRYSTAL', 'NETWORK', 'HARMONY',
    'CHAMBER', 'CONCERT', 'FORTUNE',
  ],
};

const LETTER_FREQ: Record<string, number> = {
  E: 12, A: 11, R: 10, O: 9, T: 10, L: 9, I: 9, S: 11, N: 9, C: 8,
  U: 6, Y: 5, D: 7, H: 6, P: 6, M: 6, G: 5, B: 4, F: 4, K: 3,
  W: 3, V: 2, Z: 1, X: 1, Q: 1, J: 1,
};

function quickHeuristicScore(word: string): number {
  const seen = new Set<string>();
  let score = 0;
  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    if (!seen.has(ch)) {
      seen.add(ch);
      score += LETTER_FREQ[ch] ?? 2;
    }
  }
  return score;
}

const DICTIONARY_BY_LEN: Record<WordLength, string[]> = {
  5: Array.from(
    new Set([...ALL_ANSWER_WORDS.map((w) => w.word), ...Array.from(VALID_GUESS_SET)])
  ).sort((a, b) => quickHeuristicScore(b) - quickHeuristicScore(a)),
  6: Array.from(
    new Set([
      ...getAnswerPoolByLength(6).map((w) => w.word),
      ...Array.from(VALID_GUESS_SET_6),
    ])
  ).sort((a, b) => quickHeuristicScore(b) - quickHeuristicScore(a)),
  7: Array.from(
    new Set([
      ...getAnswerPoolByLength(7).map((w) => w.word),
      ...Array.from(VALID_GUESS_SET_7),
    ])
  ).sort((a, b) => quickHeuristicScore(b) - quickHeuristicScore(a)),
};

export function getSortedDictionary(length: WordLength = 5): string[] {
  return DICTIONARY_BY_LEN[length] || DICTIONARY_BY_LEN[5];
}

export function evaluatePatternCode(guess: string, target: string): number {
  const len = target.length;
  const res = new Array<number>(len).fill(0);
  const counts: Record<string, number> = {};

  for (let i = 0; i < len; i++) {
    const t = target[i];
    if (guess[i] === t) {
      res[i] = 2;
    } else {
      counts[t] = (counts[t] || 0) + 1;
    }
  }

  for (let i = 0; i < len; i++) {
    if (res[i] === 2) continue;
    const g = guess[i];
    if (counts[g] && counts[g] > 0) {
      res[i] = 1;
      counts[g] -= 1;
    }
  }

  let code = 0;
  for (let i = 0; i < len; i++) {
    code = code * 3 + res[i];
  }
  return code;
}

export function evalRowToCode(rowEval: TileStatus[]): number {
  let code = 0;
  for (let i = 0; i < rowEval.length; i++) {
    const mult = rowEval[i] === 'correct' ? 2 : rowEval[i] === 'present' ? 1 : 0;
    code = code * 3 + mult;
  }
  return code;
}

export function filterCandidatesByStep(
  candidates: string[],
  guess: string,
  rowEval: TileStatus[]
): string[] {
  const upperGuess = guess.toUpperCase();
  const targetCode = evalRowToCode(rowEval);
  return candidates.filter((cand) => evaluatePatternCode(upperGuess, cand) === targetCode);
}

export function filterValidCandidates(
  guesses: string[],
  evaluations: TileStatus[][],
  basePool?: string[]
): string[] {
  const len = (guesses[0]?.length || evaluations[0]?.length || 5) as WordLength;
  let pool = basePool || getSortedDictionary(len === 6 || len === 7 ? len : 5);
  for (let i = 0; i < guesses.length; i++) {
    const ev = evaluations[i];
    if (!ev) continue;
    pool = filterCandidatesByStep(pool, guesses[i], ev);
  }
  return pool;
}

export function findBestGuessForState(
  candidates: string[],
  turnIndex: number,
  excludeWords: Set<string> = new Set(),
  wordLength?: WordLength
): { word: string; expectedElimPct: number } {
  const len = (wordLength || candidates[0]?.length || 5) as WordLength;
  const safeLen: WordLength = len === 6 || len === 7 ? len : 5;
  const defaultOpener = safeLen === 7 ? 'LANTERN' : safeLen === 6 ? 'SLATES' : 'SLATE';

  if (candidates.length === 0) {
    return { word: defaultOpener, expectedElimPct: 0 };
  }
  if (candidates.length === 1) {
    return { word: candidates[0], expectedElimPct: 100 };
  }
  if (turnIndex === 0) {
    return { word: defaultOpener, expectedElimPct: 94 };
  }

  const dict = getSortedDictionary(safeLen);
  const highValueProbes = HIGH_VALUE_PROBES_BY_LEN[safeLen];
  const candidateSet = new Set(candidates);
  const probes: string[] = [];
  const seen = new Set<string>();

  for (const w of candidates) {
    if (probes.length >= 45) break;
    if (!excludeWords.has(w) && !seen.has(w)) {
      seen.add(w);
      probes.push(w);
    }
  }

  if (candidates.length > 2) {
    for (const w of highValueProbes) {
      if (!excludeWords.has(w) && !seen.has(w)) {
        seen.add(w);
        probes.push(w);
      }
    }
    if (candidates.length > 20) {
      for (const w of dict) {
        if (probes.length >= 75) break;
        if (!excludeWords.has(w) && !seen.has(w)) {
          seen.add(w);
          probes.push(w);
        }
      }
    }
  }

  const total = candidates.length;
  let bestWord = candidates[0];
  let bestExpectedRemaining = Infinity;

  for (const probe of probes) {
    const buckets = new Map<number, number>();
    for (let i = 0; i < total; i++) {
      const code = evaluatePatternCode(probe, candidates[i]);
      buckets.set(code, (buckets.get(code) || 0) + 1);
    }

    let sumSquares = 0;
    buckets.forEach((count) => {
      sumSquares += count * count;
    });
    let expectedRemaining = sumSquares / total;

    if (candidateSet.has(probe)) {
      expectedRemaining -= 0.15;
    }

    if (expectedRemaining < bestExpectedRemaining) {
      bestExpectedRemaining = expectedRemaining;
      bestWord = probe;
    }
  }

  const expectedElimPct = Math.max(
    0,
    Math.min(99, Math.round(((total - bestExpectedRemaining) / total) * 100))
  );

  return { word: bestWord, expectedElimPct };
}

interface ClueCheck {
  brokeGreen: boolean;
  droppedYellow: string[];
  reusedGray: string[];
  yellowSameSpot: string[];
}

function checkClueCompliance(
  guess: string,
  priorGuesses: string[],
  priorEvaluations: TileStatus[][]
): ClueCheck {
  const len = guess.length;
  const lockedGreens: Record<number, string> = {};
  const confirmedPresent = new Set<string>();
  const confirmedAbsent = new Set<string>();
  const yellowPositions: Record<number, Set<string>> = {};

  for (let r = 0; r < priorGuesses.length; r++) {
    const g = priorGuesses[r].toUpperCase();
    const ev = priorEvaluations[r];
    if (!ev) continue;
    const positiveInRow = new Set<string>();
    for (let i = 0; i < len; i++) {
      if (ev[i] === 'correct') {
        lockedGreens[i] = g[i];
        confirmedPresent.add(g[i]);
        positiveInRow.add(g[i]);
      } else if (ev[i] === 'present') {
        confirmedPresent.add(g[i]);
        positiveInRow.add(g[i]);
        if (!yellowPositions[i]) yellowPositions[i] = new Set();
        yellowPositions[i].add(g[i]);
      }
    }
    for (let i = 0; i < len; i++) {
      if (ev[i] === 'absent' && !positiveInRow.has(g[i])) {
        confirmedAbsent.add(g[i]);
      }
    }
  }

  const brokeGreen = Object.entries(lockedGreens).some(
    ([pos, ch]) => guess[Number(pos)] !== ch
  );
  const droppedYellow = Array.from(confirmedPresent).filter(
    (ch) => !guess.includes(ch)
  );
  const reusedGray = Array.from(
    new Set(guess.split('').filter((ch) => confirmedAbsent.has(ch)))
  );
  const yellowSameSpot: string[] = [];
  for (let i = 0; i < len; i++) {
    if (yellowPositions[i]?.has(guess[i])) {
      yellowSameSpot.push(guess[i]);
    }
  }

  return {
    brokeGreen,
    droppedYellow,
    reusedGray,
    yellowSameSpot: Array.from(new Set(yellowSameSpot)),
  };
}

/**
 * Checks if the player narrowed candidates to 1 prior to their solving guess ("Forced Mate").
 */
export function detectForcedMate(
  secretWord: string,
  guesses: string[],
  evaluations: TileStatus[][],
  won: boolean
): boolean {
  if (!won || guesses.length < 2) return false;
  const secret = secretWord.toUpperCase();
  const len = (secret.length === 6 || secret.length === 7 ? secret.length : 5) as WordLength;
  const dict = getSortedDictionary(len);
  let pool = dict.includes(secret) ? dict : [secret, ...dict];

  for (let i = 0; i < guesses.length - 1; i++) {
    const ev = evaluations[i] || evaluateGuess(guesses[i], secret);
    pool = filterCandidatesByStep(pool, guesses[i], ev);
    if (pool.length === 1 && pool[0] === secret) {
      return true;
    }
  }
  return false;
}

export function analyzeGameWithEngine(match: MatchRecord): MatchReviewSummary {
  const secret = match.secretWord.toUpperCase();
  const rawLen = match.wordLength || secret.length || 5;
  const wordLen: WordLength = rawLen === 6 || rawLen === 7 ? rawLen : 5;
  const sortedDict = getSortedDictionary(wordLen);
  const basePool = sortedDict.includes(secret) ? sortedDict : [secret, ...sortedDict];

  if (match.guesses.length === 0) {
    return {
      overallAccuracy: match.resigned || match.timedOut ? 0 : 100,
      moves: [],
      initialCandidateCount: basePool.length,
      forcedMateAchieved: false,
    };
  }

  let currentCandidates = basePool;
  const usedGuesses = new Set<string>();
  const moves: MoveReviewItem[] = [];
  let forcedMateAchieved = false;

  for (let idx = 0; idx < match.guesses.length; idx++) {
    const guess = match.guesses[idx].toUpperCase();
    const rowEval = match.evaluations[idx] || evaluateGuess(guess, secret);
    const candidatesBefore = currentCandidates.length;
    const nextCandidates = filterCandidatesByStep(currentCandidates, guess, rowEval);
    const candidatesAfter = nextCandidates.length;
    const isExactWin = guess === secret;

    if (
      match.won &&
      idx < match.guesses.length - 1 &&
      candidatesAfter === 1 &&
      nextCandidates[0] === secret
    ) {
      forcedMateAchieved = true;
    }

    const eliminationPct =
      candidatesBefore <= 1
        ? isExactWin
          ? 100
          : 0
        : Math.min(
            100,
            Math.max(
              0,
              Math.round(
                ((candidatesBefore - candidatesAfter) / candidatesBefore) * 100
              )
            )
          );

    const bestEngineMove = findBestGuessForState(
      currentCandidates,
      idx,
      usedGuesses,
      wordLen
    );
    const compliance = checkClueCompliance(
      guess,
      match.guesses.slice(0, idx),
      match.evaluations.slice(0, idx)
    );

    const uniqueCount = new Set(guess.split('')).size;
    let rating: MoveRating = 'Good';
    let accuracy = 84;
    let note = `Eliminated ${eliminationPct}% of remaining possibilities.`;

    if (idx === 0) {
      if (isExactWin) {
        rating = 'Brilliant';
        accuracy = 100;
        note = 'Immediate turn-1 solve against the full lexicon!';
      } else if (BOOK_OPENERS.has(guess)) {
        rating = 'Book';
        accuracy = 97;
        note = `Recognized Book opener (${eliminationPct}% field elimination).`;
      } else if (eliminationPct >= 88 && uniqueCount === wordLen) {
        rating = 'Great';
        accuracy = 92;
        note = `High-entropy opener cutting ${candidatesBefore} words down to ${candidatesAfter}.`;
      } else if (uniqueCount >= wordLen - 1 && eliminationPct >= 65) {
        rating = 'Good';
        accuracy = 82;
        note = `Solid ${uniqueCount}-unique-letter opener (${eliminationPct}% eliminated).`;
      } else if (uniqueCount < wordLen - 1 || eliminationPct < 45) {
        rating = 'Inaccuracy';
        accuracy = Math.max(45, Math.min(68, eliminationPct + 15));
        note =
          uniqueCount < wordLen - 1
            ? 'Repeated letters on turn 1 forfeited early search bandwidth.'
            : `Low-coverage opener eliminated only ${eliminationPct}% of candidates.`;
      } else {
        rating = 'Good';
        accuracy = 78;
        note = `Functional opener leaving ${candidatesAfter} possibilities.`;
      }
    } else {
      const hasHardContradiction =
        compliance.brokeGreen || compliance.droppedYellow.length > 0;
      const hasSoftMistake =
        compliance.reusedGray.length > 0 || compliance.yellowSameSpot.length > 0;

      if (
        !isExactWin &&
        hasHardContradiction &&
        (compliance.brokeGreen || compliance.droppedYellow.length >= 2 || hasSoftMistake)
      ) {
        rating = 'Blunder';
        accuracy = 28;
        const reasons: string[] = [];
        if (compliance.brokeGreen) reasons.push('moved a confirmed green letter');
        if (compliance.droppedYellow.length > 0) {
          reasons.push(`omitted yellow ${compliance.droppedYellow.join(', ')}`);
        }
        note = `Impossible solution: ${reasons.join(' and ')}.`;
      } else if (isExactWin && candidatesBefore >= 10) {
        rating = 'Brilliant';
        accuracy = 100;
        note = `Clutch pinpoint solve from ${candidatesBefore} remaining candidates!`;
      } else if (isExactWin && idx >= 4 && candidatesBefore >= 2) {
        rating = 'Brilliant';
        accuracy = 99;
        note = `Clutch late-board solve on turn ${idx + 1} with fewer than 2 tries left.`;
      } else if (!isExactWin && candidatesBefore >= 10 && candidatesAfter <= 2) {
        rating = 'Brilliant';
        accuracy = 99;
        note = `Brilliant squeeze: narrowed ${candidatesBefore} candidates down to ${candidatesAfter}.`;
      } else if (!isExactWin && hasSoftMistake) {
        rating = 'Mistake';
        accuracy = 52;
        if (compliance.reusedGray.length > 0) {
          note = `Reused eliminated gray letter${compliance.reusedGray.length > 1 ? 's' : ''} (${compliance.reusedGray.join(', ')}).`;
        } else {
          note = `Replayed yellow letter (${compliance.yellowSameSpot.join(', ')}) in the same wrong slot.`;
        }
      } else if (!isExactWin && hasHardContradiction) {
        rating = 'Blunder';
        accuracy = 36;
        note = `Contradicted confirmed clues (omitted ${compliance.droppedYellow.join(', ')}).`;
      } else if (isExactWin || guess === bestEngineMove.word) {
        rating = 'Best';
        accuracy = isExactWin ? 97 : 96;
        note = isExactWin
          ? 'Cleanest clinical solve for the active candidate set.'
          : `Engine #1 choice (${eliminationPct}% eliminated).`;
      } else if (eliminationPct > 85) {
        rating = 'Great';
        accuracy = 93;
        note = `Great split: eliminated ${eliminationPct}% of remaining words (${candidatesBefore} → ${candidatesAfter}).`;
      } else if (candidatesBefore > 3 && eliminationPct < 40) {
        rating = 'Inaccuracy';
        accuracy = 64;
        note = `Suboptimal split: only eliminated ${eliminationPct}% of ${candidatesBefore} valid candidates.`;
      } else {
        rating = 'Good';
        accuracy = Math.min(90, Math.max(74, Math.round(68 + eliminationPct * 0.22)));
        note = `Consistent elimination (${candidatesBefore} → ${candidatesAfter} candidates).`;
      }
    }

    const needsAlternative =
      (rating === 'Inaccuracy' || rating === 'Mistake' || rating === 'Blunder') &&
      bestEngineMove.word !== guess;

    moves.push({
      row: idx + 1,
      guess,
      rating,
      accuracy,
      note,
      candidatesBefore,
      candidatesAfter,
      eliminationPct,
      remainingSample: nextCandidates.slice(0, 6),
      bestAlternative: needsAlternative ? bestEngineMove.word : undefined,
      bestAlternativeElimPct: needsAlternative
        ? bestEngineMove.expectedElimPct
        : undefined,
    });

    usedGuesses.add(guess);
    currentCandidates = nextCandidates;
  }

  const rawAvg = Math.round(
    moves.reduce((acc, m) => acc + m.accuracy, 0) / moves.length
  );
  const overallAccuracy = match.resigned || match.timedOut
    ? Math.max(0, Math.round(rawAvg * 0.72))
    : rawAvg;

  return {
    overallAccuracy,
    moves,
    initialCandidateCount: basePool.length,
    forcedMateAchieved,
  };
}
