import {
  HabitDiagnostics,
  MatchCoachInsight,
  MatchRecord,
  MatchReviewSummary,
  OpenerEvaluation,
  OpenerWinRateStat,
} from '../types/game';
import { analyzeGameWithEngine } from './stockfishEngine';

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
const TOP_CONSONANTS = new Set(['R', 'S', 'T', 'L', 'N', 'C', 'D', 'P', 'M']);
const RARE_LETTERS = new Set(['J', 'Q', 'X', 'Z', 'K', 'V']);

const LETTER_WEIGHTS: Record<string, number> = {
  E: 12, A: 11, R: 10, O: 9, T: 10, L: 9, I: 9, S: 11, N: 9, C: 8,
  U: 6, Y: 5, D: 7, H: 6, P: 6, M: 6, G: 5, B: 4, F: 4, K: 3,
  W: 3, V: 2, Z: 1, X: 1, Q: 1, J: 1,
};

const OPTIMAL_OPENER_TEMPLATES = [
  { word: 'CRANE', reason: 'Tests 3 top consonants (C, R, N) + 2 prime vowels (A, E) in high-value slots.' },
  { word: 'SLATE', reason: 'Maximizes information split across S, L, T and A, E with zero duplicates.' },
  { word: 'AUDIO', reason: 'Sweeps 4 distinct vowels immediately to pin syllable structure on turn 1.' },
  { word: 'STARE', reason: 'Covers the top five high-frequency Werdull letters with strong positional alignment.' },
];

export function evaluateOpenerWord(rawWord: string): OpenerEvaluation {
  const word = rawWord.trim().toUpperCase();
  const len = Math.max(5, word.length);
  const letters = word.split('');
  const uniqueSet = new Set(letters);
  const uniqueLetters = uniqueSet.size;
  const hasDuplicates = uniqueLetters < len;

  let vowelCount = 0;
  let commonConsonants = 0;
  const rareLetters: string[] = [];
  let freqScore = 0;

  uniqueSet.forEach((ch) => {
    if (VOWELS.has(ch)) vowelCount++;
    if (TOP_CONSONANTS.has(ch)) commonConsonants++;
    if (RARE_LETTERS.has(ch)) rareLetters.push(ch);
    freqScore += LETTER_WEIGHTS[ch] ?? 2;
  });

  const maxFreqBaseline = len === 7 ? 68 : len === 6 ? 60 : 52;
  let score = Math.round((freqScore / maxFreqBaseline) * 78);

  if (!hasDuplicates) score += 14;
  else score -= (len - uniqueLetters) * 16;

  if (vowelCount >= 2 && vowelCount <= 3) score += 8;
  else if (vowelCount === 1) score -= 4;
  else if (vowelCount === 0) score -= 18;

  score -= rareLetters.length * 10;

  if (word.endsWith('E') || word.endsWith('T') || word.endsWith('R')) score += 3;
  if (word.startsWith('S') || word.startsWith('C') || word.startsWith('T')) score += 3;

  score = Math.max(8, Math.min(99, score));

  let grade: OpenerEvaluation['grade'];
  if (score >= 86) grade = 'Optimal';
  else if (score >= 70) grade = 'Solid';
  else if (score >= 52) grade = 'Fair';
  else grade = 'Weak';

  const issues: string[] = [];
  if (hasDuplicates) {
    issues.push('contains duplicate letters that waste an early information slot');
  }
  if (rareLetters.length > 0) {
    issues.push(`uses low-frequency letter${rareLetters.length > 1 ? 's' : ''} (${rareLetters.join(', ')})`);
  }
  if (vowelCount < 2) {
    issues.push('tests too few vowels on turn 1');
  }

  const summary =
    issues.length === 0
      ? `${word} covers ${len} unique high-frequency letters with strong vowel/consonant balance.`
      : `${word} ${issues.join(' and ')}.`;

  const suggestions =
    grade === 'Optimal'
      ? ['STARE', 'SLATE']
      : OPTIMAL_OPENER_TEMPLATES.slice(0, 3).map((o) => o.word);

  return {
    word,
    score,
    grade,
    uniqueLetters,
    vowelCount,
    commonConsonants,
    hasDuplicates,
    rareLetters,
    summary,
    suggestions,
  };
}

export function analyzeMatch(match: MatchRecord): MatchCoachInsight {
  const opener = (match.guesses[0] || '').toUpperCase();
  const openerEval = evaluateOpenerWord(opener);
  const len = match.secretWord.length || 5;

  const confirmedAbsent = new Set<string>();
  const confirmedPresent = new Set<string>();
  const grayLetterReuses: { row: number; letters: string[] }[] = [];
  const missedYellows: { row: number; letters: string[] }[] = [];
  let repeatedLettersInEarlyGuess = openerEval.hasDuplicates;

  match.guesses.forEach((rawGuess, rowIdx) => {
    const guess = rawGuess.toUpperCase();
    const rowEval = match.evaluations[rowIdx];
    if (!rowEval) return;

    if (rowIdx > 0) {
      const reused = Array.from(
        new Set(guess.split('').filter((ch) => confirmedAbsent.has(ch)))
      );
      if (reused.length > 0) {
        grayLetterReuses.push({ row: rowIdx + 1, letters: reused });
      }

      const missing = Array.from(confirmedPresent).filter(
        (ch) => !guess.includes(ch)
      );
      if (missing.length > 0) {
        missedYellows.push({ row: rowIdx + 1, letters: missing });
      }

      if (rowIdx === 1 && new Set(guess.split('')).size < len && confirmedPresent.size < 2) {
        repeatedLettersInEarlyGuess = true;
      }
    }

    const hasPositiveInRow = new Set<string>();
    for (let i = 0; i < guess.length; i++) {
      if (rowEval[i] === 'correct' || rowEval[i] === 'present') {
        hasPositiveInRow.add(guess[i]);
        confirmedPresent.add(guess[i]);
      }
    }
    for (let i = 0; i < guess.length; i++) {
      if (rowEval[i] === 'absent' && !hasPositiveInRow.has(guess[i])) {
        confirmedAbsent.add(guess[i]);
      }
    }
  });

  const tips: string[] = [];
  if (openerEval.score < 65) {
    tips.push(
      `Your opener "${opener}" scored ${openerEval.score}/100. Switch to CRANE, SLATE, or AUDIO (5L) or LANTERN (7L) to maximize early coverage.`
    );
  } else {
    tips.push(
      `Strong opener "${opener}" (${openerEval.score}/100) gave you clean early elimination.`
    );
  }

  if (grayLetterReuses.length > 0) {
    const first = grayLetterReuses[0];
    tips.push(
      `Row ${first.row} reused eliminated gray letter${first.letters.length > 1 ? 's' : ''} (${first.letters.join(', ')}). Unless fishing in a rhyme trap, avoid dead letters.`
    );
  }

  if (missedYellows.length > 0 && match.hardMode === false) {
    tips.push(
      `You left known yellow letters (${missedYellows[0].letters.join(', ')}) out on row ${missedYellows[0].row}—helpful for broad elimination, but risky if you run low on turns.`
    );
  }

  if (!match.won) {
    tips.push(
      `Target "${match.secretWord}" punished narrow guessing. When 3+ letters match a rhyme family (_ATCH / _IGHT), use turn 4 as a dedicated probe word.`
    );
  }

  return {
    matchId: match.id,
    opener,
    openerEval,
    grayLetterReuses,
    missedYellows,
    repeatedLettersInEarlyGuess,
    tips,
  };
}

export function analyzePlayerHabits(matches: MatchRecord[]): HabitDiagnostics {
  if (matches.length === 0) {
    return {
      totalAnalyzed: 0,
      averageGuessesOnWins: 0,
      weakOpenersUsed: [],
      strongOpenersUsed: [],
      totalGrayReuses: 0,
      totalMissedYellows: 0,
      headlineFinding:
        'Play your first Ranked or Casual match to unlock personalized opener and elimination telemetry.',
      actionPlan: [
        'Start with a 5-unique-letter opener like CRANE, SLATE, or AUDIO.',
        'Avoid reusing grayed-out letters unless intentionally breaking a rhyme trap.',
      ],
      recommendedOpeners: OPTIMAL_OPENER_TEMPLATES.slice(0, 3).map((o) => ({
        ...o,
        score: evaluateOpenerWord(o.word).score,
      })),
    };
  }

  const insights = matches.map(analyzeMatch);
  const wins = matches.filter((m) => m.won);
  const averageGuessesOnWins =
    wins.length > 0
      ? Number(
          (
            wins.reduce((acc, m) => acc + m.guesses.length, 0) / wins.length
          ).toFixed(2)
        )
      : 0;

  const openerCounts: Record<string, { count: number; score: number }> = {};
  let totalGrayReuses = 0;
  let totalMissedYellows = 0;

  insights.forEach((ins) => {
    if (ins.opener) {
      const existing = openerCounts[ins.opener];
      openerCounts[ins.opener] = {
        count: (existing?.count || 0) + 1,
        score: ins.openerEval.score,
      };
    }
    totalGrayReuses += ins.grayLetterReuses.length;
    totalMissedYellows += ins.missedYellows.length;
  });

  const weakOpenersUsed = Object.entries(openerCounts)
    .filter(([, v]) => v.score < 65)
    .map(([word, v]) => ({ word, count: v.count, score: v.score }))
    .sort((a, b) => a.score - b.score);

  const strongOpenersUsed = Object.entries(openerCounts)
    .filter(([, v]) => v.score >= 80)
    .map(([word, v]) => ({ word, count: v.count, score: v.score }))
    .sort((a, b) => b.score - a.score);

  let headlineFinding: string;
  if (weakOpenersUsed.length > 0) {
    const worst = weakOpenersUsed[0];
    headlineFinding = `Flagged weak opener "${worst.word}" (${worst.score}/100): duplicate or rare letters are costing you early board coverage.`;
  } else if (totalGrayReuses > 0) {
    headlineFinding = `Detected ${totalGrayReuses} turn${totalGrayReuses > 1 ? 's' : ''} where confirmed gray letters were replayed—tightening letter discipline can shave 0.5 guesses off your average.`;
  } else {
    headlineFinding = `Solid tactical discipline across ${matches.length} match${matches.length > 1 ? 'es' : ''}. Your opener selection and elimination hygiene are tracking cleanly.`;
  }

  const actionPlan: string[] = [];
  if (weakOpenersUsed.length > 0) {
    actionPlan.push(
      `Replace ${weakOpenersUsed.map((w) => w.word).join(', ')} with CRANE, SLATE, or AUDIO to test 5 distinct high-frequency letters on turn 1.`
    );
  } else {
    actionPlan.push(
      'Maintain high-entropy openers and pair turn 1 with a complementary consonant probe on turn 2 if fewer than 2 tiles hit.'
    );
  }

  if (totalGrayReuses > 0) {
    actionPlan.push(
      'Check the keyboard before submitting turn 2–4: avoid re-entering dark gray letters unless clearing a 4-way rhyme trap.'
    );
  } else {
    actionPlan.push(
      'Zero gray-letter waste detected—keep isolating yellow placements across common slots.'
    );
  }

  actionPlan.push(
    'At 1800+ Elo, anticipate 7-letter words, double letters (JAZZY, CIVIC), and rare consonants (J, Q, X, Z) once common letters miss.'
  );

  return {
    totalAnalyzed: matches.length,
    averageGuessesOnWins,
    weakOpenersUsed,
    strongOpenersUsed,
    totalGrayReuses,
    totalMissedYellows,
    headlineFinding,
    actionPlan,
    recommendedOpeners: OPTIMAL_OPENER_TEMPLATES.slice(0, 3).map((o) => ({
      ...o,
      score: evaluateOpenerWord(o.word).score,
    })),
  };
}

export function evaluateMatchAccuracy(match: MatchRecord): MatchReviewSummary {
  return analyzeGameWithEngine(match);
}

export function computeOpenerStats(matches: MatchRecord[]): OpenerWinRateStat[] {
  const map = new Map<
    string,
    { games: number; wins: number; winGuessesSum: number; netElo: number }
  >();

  for (const m of matches) {
    const opener = (m.guesses[0] || '').trim().toUpperCase();
    if (!opener) continue;
    const prev = map.get(opener) || { games: 0, wins: 0, winGuessesSum: 0, netElo: 0 };
    prev.games += 1;
    if (m.won) {
      prev.wins += 1;
      prev.winGuessesSum += m.guesses.length;
    }
    if (m.mode === 'ranked' && !m.isPlacement) {
      prev.netElo += m.eloDelta;
    }
    map.set(opener, prev);
  }

  const rows: OpenerWinRateStat[] = [];
  map.forEach((v, word) => {
    rows.push({
      word,
      games: v.games,
      wins: v.wins,
      winRate: v.games > 0 ? Math.round((v.wins / v.games) * 100) : 0,
      avgGuesses:
        v.wins > 0 ? Number((v.winGuessesSum / v.wins).toFixed(2)) : 0,
      netElo: v.netElo,
    });
  });

  return rows.sort((a, b) => {
    if (b.games !== a.games) return b.games - a.games;
    if (b.winRate !== a.winRate) return b.winRate - a.winRate;
    return b.netElo - a.netElo;
  });
}
