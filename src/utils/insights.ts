import { MatchRecord, WordLength } from '../types/game';
import { analyzeGameWithEngine } from './stockfishEngine';

export interface LengthBreakdownStat {
  length: WordLength;
  games: number;
  wins: number;
  winRate: number;
  avgGuesses: number;
}

export interface WeaknessFinding {
  id: string;
  label: string;
  detail: string;
  tip: string;
  sampleSize: number;
  metricValue: string;
  severity: 'high' | 'moderate' | 'strong';
}

export interface PlayerInsightsSummary {
  totalGames: number;
  totalWins: number;
  overallWinRate: number;
  overallAccuracyPct: number;
  avgGuessesPerWin: number;
  byLength: LengthBreakdownStat[];
  weaknesses: WeaknessFinding[];
}

const RARE_CONSONANTS = /[QXZJV]/;
const STANDARD_VOWELS = /[AEIOU]/;

function countGrayReusesInMatch(match: MatchRecord): number {
  const confirmedAbsent = new Set<string>();
  let reuses = 0;

  for (let r = 0; r < match.guesses.length; r++) {
    const guess = match.guesses[r].toUpperCase();
    const ev = match.evaluations[r];
    if (!ev) continue;

    if (r > 0) {
      const reused = new Set<string>();
      for (const ch of guess) {
        if (confirmedAbsent.has(ch)) reused.add(ch);
      }
      if (reused.size > 0) reuses += 1;
    }

    const positiveInRow = new Set<string>();
    for (let i = 0; i < guess.length; i++) {
      if (ev[i] === 'correct' || ev[i] === 'present') {
        positiveInRow.add(guess[i]);
      }
    }
    for (let i = 0; i < guess.length; i++) {
      if (ev[i] === 'absent' && !positiveInRow.has(guess[i])) {
        confirmedAbsent.add(guess[i]);
      }
    }
  }
  return reuses;
}

export function computePlayerInsights(matches: MatchRecord[]): PlayerInsightsSummary {
  const totalGames = matches.length;
  const wonMatches = matches.filter((m) => m.won && !m.resigned);
  const totalWins = wonMatches.length;
  const overallWinRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;

  const avgGuessesPerWin =
    totalWins > 0
      ? Number(
          (
            wonMatches.reduce((sum, m) => sum + m.guesses.length, 0) / totalWins
          ).toFixed(1)
        )
      : 0;

  const overallAccuracyPct =
    totalGames > 0
      ? Math.round(
          matches.reduce(
            (sum, m) => sum + analyzeGameWithEngine(m).overallAccuracy,
            0
          ) / totalGames
        )
      : 0;

  const lengths: WordLength[] = [5, 6, 7];
  const byLength: LengthBreakdownStat[] = lengths.map((length) => {
    const group = matches.filter(
      (m) => ((m.wordLength || m.secretWord.length || 5) as number) === length
    );
    const groupWins = group.filter((m) => m.won && !m.resigned);
    const winRate =
      group.length > 0 ? Math.round((groupWins.length / group.length) * 100) : 0;
    const avgGuesses =
      groupWins.length > 0
        ? Number(
            (
              groupWins.reduce((sum, m) => sum + m.guesses.length, 0) /
              groupWins.length
            ).toFixed(1)
          )
        : 0;

    return {
      length,
      games: group.length,
      wins: groupWins.length,
      winRate,
      avgGuesses,
    };
  });

  if (totalGames === 0) {
    return {
      totalGames: 0,
      totalWins: 0,
      overallWinRate: 0,
      overallAccuracyPct: 0,
      avgGuessesPerWin: 0,
      byLength,
      weaknesses: [],
    };
  }

  const weaknesses: WeaknessFinding[] = [];

  // 1. Double / Repeated Letters
  const doubleMatches = matches.filter((m) => {
    const w = m.secretWord.toUpperCase();
    return new Set(w.split('')).size < w.length;
  });
  if (doubleMatches.length > 0) {
    const doubleWins = doubleMatches.filter((m) => m.won && !m.resigned).length;
    const doubleRate = Math.round((doubleWins / doubleMatches.length) * 100);
    weaknesses.push({
      id: 'double_letters',
      label: 'Double-Letter Targets',
      detail: `Won ${doubleWins}/${doubleMatches.length} games against words with repeated letters.`,
      tip: 'Once common vowels miss or repeat slots seem tight, test duplicate letters early instead of assuming 5 unique glyphs.',
      sampleSize: doubleMatches.length,
      metricValue: `${doubleRate}% win rate`,
      severity: doubleRate < 60 ? 'high' : doubleRate < 80 ? 'moderate' : 'strong',
    });
  }

  // 2. Rare Consonants (Q/X/Z/J/V)
  const rareMatches = matches.filter((m) =>
    RARE_CONSONANTS.test(m.secretWord.toUpperCase())
  );
  if (rareMatches.length > 0) {
    const rareWins = rareMatches.filter((m) => m.won && !m.resigned).length;
    const rareRate = Math.round((rareWins / rareMatches.length) * 100);
    weaknesses.push({
      id: 'rare_consonants',
      label: 'Rare Consonants (Q / X / Z / J / V)',
      detail: `Won ${rareWins}/${rareMatches.length} matches featuring high-difficulty consonants.`,
      tip: 'When standard consonants run dry by row 3, probe V, J, Z, X, or QU clusters deliberately.',
      sampleSize: rareMatches.length,
      metricValue: `${rareRate}% win rate`,
      severity: rareRate < 60 ? 'high' : rareRate < 80 ? 'moderate' : 'strong',
    });
  }

  // 3. No-Standard-Vowel (Y-only) Words
  const yOnlyMatches = matches.filter(
    (m) => !STANDARD_VOWELS.test(m.secretWord.toUpperCase())
  );
  if (yOnlyMatches.length > 0) {
    const yWins = yOnlyMatches.filter((m) => m.won && !m.resigned).length;
    const yRate = Math.round((yWins / yOnlyMatches.length) * 100);
    weaknesses.push({
      id: 'y_only_vowels',
      label: 'Zero-AEIOU Words (Y-Vowel)',
      detail: `Won ${yWins}/${yOnlyMatches.length} puzzles lacking A/E/I/O/U (e.g., GLYPH, CRYPT).`,
      tip: 'If turn 1–2 eliminates 4+ standard vowels, immediately anchor Y in slot 2 or 5.',
      sampleSize: yOnlyMatches.length,
      metricValue: `${yRate}% win rate`,
      severity: yRate < 60 ? 'high' : yRate < 80 ? 'moderate' : 'strong',
    });
  }

  // 4. Gray-Letter Reuse Discipline
  const totalGrayReuses = matches.reduce(
    (sum, m) => sum + countGrayReusesInMatch(m),
    0
  );
  if (totalGrayReuses > 0 || totalGames >= 1) {
    const perGame = Number((totalGrayReuses / totalGames).toFixed(1));
    weaknesses.push({
      id: 'gray_reuse',
      label: 'Gray-Letter Reuses',
      detail: `${totalGrayReuses} turn${totalGrayReuses === 1 ? '' : 's'} replayed an eliminated gray letter across ${totalGames} game${totalGames === 1 ? '' : 's'}.`,
      tip: 'Use Trap Trainer probes from unplayed consonants instead of burning slots on dead gray tiles.',
      sampleSize: totalGames,
      metricValue: `${perGame}/game`,
      severity: totalGrayReuses >= 3 ? 'high' : totalGrayReuses >= 1 ? 'moderate' : 'strong',
    });
  }

  const order: Record<WeaknessFinding['severity'], number> = {
    high: 0,
    moderate: 1,
    strong: 2,
  };
  weaknesses.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    totalGames,
    totalWins,
    overallWinRate,
    overallAccuracyPct,
    avgGuessesPerWin,
    byLength,
    weaknesses,
  };
}
