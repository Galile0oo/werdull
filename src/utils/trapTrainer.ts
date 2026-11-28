import { TileStatus } from '../types/game';
import { evaluateGuess, isValidGuessWord } from './wordleEngine';

export interface TrapDrill {
  id: string;
  title: string;
  familyLabel: string;
  targetWord: string;
  givenGuesses: string[];
  givenEvals: TileStatus[][];
  remainingCandidates: string[];
  variablePosition: number;
  trapLetters: string[];
  recommendedProbe: string;
  explanation: string;
}

export interface TrapProbeEvaluation {
  guess: string;
  validWord: boolean;
  passed: boolean;
  outcome: 'invalid' | 'optimal' | 'good' | 'gamble' | 'wasted';
  testedLetters: string[];
  testedCandidatesCount: number;
  distinctOutcomes: number;
  worstCaseRemaining: number;
  remainingTotal: number;
  feedback: string;
  recommendedProbe: string;
}

function buildDrill(config: {
  id: string;
  title: string;
  familyLabel: string;
  targetWord: string;
  givenGuesses: string[];
  remainingCandidates: string[];
  variablePosition: number;
  recommendedProbe: string;
  explanation: string;
}): TrapDrill {
  const givenEvals = config.givenGuesses.map((g) => evaluateGuess(g, config.targetWord));
  const trapLetters = Array.from(
    new Set(config.remainingCandidates.map((w) => w[config.variablePosition]))
  );
  return {
    ...config,
    givenEvals,
    trapLetters,
  };
}

export const TRAP_DRILLS: TrapDrill[] = [
  buildDrill({
    id: 'trap_atch',
    title: 'Find the Starting Letter (_ A T C H)',
    familyLabel: '_ A T C H',
    targetWord: 'WATCH',
    givenGuesses: ['AUDIO', 'FROND', 'SAUTE', 'DITCH'],
    remainingCandidates: [
      'BATCH',
      'CATCH',
      'HATCH',
      'LATCH',
      'MATCH',
      'PATCH',
      'WATCH',
    ],
    variablePosition: 0,
    recommendedProbe: 'PLUMB',
    explanation:
      '7 words ending in _ATCH are still possible (B, C, H, L, M, P, W) and you only have 2 guesses left. Playing PLUMB checks P, L, M, and B all at once so you know the exact answer for your final guess.',
  }),
  buildDrill({
    id: 'trap_ound',
    title: 'Find the Starting Letter (_ O U N D)',
    familyLabel: '_ O U N D',
    targetWord: 'SOUND',
    givenGuesses: ['GAVEL', 'KITTY', 'CLOUD', 'COUNT'],
    remainingCandidates: [
      'BOUND',
      'FOUND',
      'HOUND',
      'MOUND',
      'POUND',
      'ROUND',
      'SOUND',
      'WOUND',
    ],
    variablePosition: 0,
    recommendedProbe: 'SWAMP',
    explanation:
      '8 words ending in _OUND are still possible (B, F, H, M, P, R, S, W). Instead of guessing one at a time, SWAMP checks S, W, M, and P together in a single turn.',
  }),
  buildDrill({
    id: 'trap_ight',
    title: 'Find the Starting Letter (_ I G H T)',
    familyLabel: '_ I G H T',
    targetWord: 'MIGHT',
    givenGuesses: ['AUDIO', 'BEACH', 'VOUCH', 'EIGHT'],
    remainingCandidates: [
      'FIGHT',
      'LIGHT',
      'MIGHT',
      'NIGHT',
      'RIGHT',
      'SIGHT',
      'TIGHT',
      'WIGHT',
    ],
    variablePosition: 0,
    recommendedProbe: 'FLINT',
    explanation:
      '8 words ending in _IGHT are still possible with 2 guesses left. Guessing FIGHT or LIGHT is pure luck—a test word like FLINT checks F, L, N, and T all in one turn.',
  }),
  buildDrill({
    id: 'trap_ore',
    title: 'Find the Missing 2nd Letter (S _ O R E)',
    familyLabel: 'S _ O R E',
    targetWord: 'SPORE',
    givenGuesses: ['BUILD', 'GAMMA', 'FLARE', 'SMOKE'],
    remainingCandidates: [
      'SCORE',
      'SHORE',
      'SNORE',
      'SPORE',
      'STORE',
      'SWORE',
    ],
    variablePosition: 1,
    recommendedProbe: 'WATCH',
    explanation:
      '6 words matching S_ORE are still possible (missing letter could be C, H, N, P, T, or W). WATCH tests W, T, C, and H all at once.',
  }),
  buildDrill({
    id: 'trap_aste',
    title: 'Find the Starting Letter (_ A S T E)',
    familyLabel: '_ A S T E',
    targetWord: 'PASTE',
    givenGuesses: ['FJORD', 'QUILL', 'BRIDE', 'NASTY'],
    remainingCandidates: ['CASTE', 'HASTE', 'PASTE', 'TASTE', 'WASTE'],
    variablePosition: 0,
    recommendedProbe: 'CHUMP',
    explanation:
      '5 words ending in _ASTE are left (C, H, P, T, W) with 2 guesses remaining. CHUMP tests C, H, and P at once—and if all 3 miss, you only have TASTE and WASTE left.',
  }),
  buildDrill({
    id: 'trap_olly',
    title: 'Find the Starting Letter (_ O L L Y)',
    familyLabel: '_ O L L Y',
    targetWord: 'JOLLY',
    givenGuesses: ['CRANE', 'SPILT', 'MOULT', 'BULLY'],
    remainingCandidates: ['DOLLY', 'FOLLY', 'GOLLY', 'HOLLY', 'JOLLY'],
    variablePosition: 0,
    recommendedProbe: 'FUDGE',
    explanation:
      '5 words ending in _OLLY are left (D, F, G, H, J). Guessing one of them leaves it to luck, whereas FUDGE checks F, D, and G in a single guess.',
  }),
];

export function evaluateTrapProbeGuess(
  drill: TrapDrill,
  rawGuess: string
): TrapProbeEvaluation {
  const guess = rawGuess.trim().toUpperCase();
  const total = drill.remainingCandidates.length;

  if (guess.length !== 5 || !/^[A-Z]{5}$/.test(guess) || !isValidGuessWord(guess, 5)) {
    return {
      guess,
      validWord: false,
      passed: false,
      outcome: 'invalid',
      testedLetters: [],
      testedCandidatesCount: 0,
      distinctOutcomes: 0,
      worstCaseRemaining: total,
      remainingTotal: total,
      feedback: 'Please type a real 5-letter English word.',
      recommendedProbe: drill.recommendedProbe,
    };
  }

  // Exact Wordle clue bucketing across all remaining trap candidates
  const buckets = new Map<string, number>();
  for (const cand of drill.remainingCandidates) {
    const key = evaluateGuess(guess, cand).join(',');
    buckets.set(key, (buckets.get(key) || 0) + 1);
  }

  const distinctOutcomes = buckets.size;
  const worstCaseRemaining = Math.max(...Array.from(buckets.values()));

  const guessLetters = new Set(guess.split(''));
  const testedLetters = drill.trapLetters.filter((ch) => {
    if (!guessLetters.has(ch)) return false;
    return distinctOutcomes >= 2;
  });
  const testedText = testedLetters.join(', ');

  if (distinctOutcomes >= 4) {
    return {
      guess,
      validWord: true,
      passed: true,
      outcome: 'optimal',
      testedLetters,
      testedCandidatesCount: distinctOutcomes - 1,
      distinctOutcomes,
      worstCaseRemaining,
      remainingTotal: total,
      feedback:
        testedLetters.length > 0
          ? `Great move! ${guess} tests ${testedLetters.length} missing letters (${testedText}) in one turn, leaving at most ${worstCaseRemaining} word${worstCaseRemaining === 1 ? '' : 's'} for your final guess.`
          : `Great move! ${guess} separates the remaining ${total} words cleanly so you're set up for your final guess.`,
      recommendedProbe: drill.recommendedProbe,
    };
  }

  if (distinctOutcomes === 3) {
    return {
      guess,
      validWord: true,
      passed: true,
      outcome: 'good',
      testedLetters,
      testedCandidatesCount: 2,
      distinctOutcomes,
      worstCaseRemaining,
      remainingTotal: total,
      feedback:
        testedLetters.length > 0
          ? `Nice! ${guess} checks ${testedLetters.length} missing letters (${testedText}) at once. Want to test even more? Try ${drill.recommendedProbe}.`
          : `Nice! ${guess} narrows down the ${total} possible words. A word like ${drill.recommendedProbe} tests even more missing letters at once.`,
      recommendedProbe: drill.recommendedProbe,
    };
  }

  if (distinctOutcomes === 2) {
    return {
      guess,
      validWord: true,
      passed: false,
      outcome: 'gamble',
      testedLetters,
      testedCandidatesCount: 1,
      distinctOutcomes,
      worstCaseRemaining,
      remainingTotal: total,
      feedback: `Too risky! ${guess} only tests ${testedText || '1 possibility'}. If that letter isn't right, up to ${worstCaseRemaining} words are still left with only 1 guess remaining. Try a word like ${drill.recommendedProbe} that checks multiple missing letters together.`,
      recommendedProbe: drill.recommendedProbe,
    };
  }

  return {
    guess,
    validWord: true,
    passed: false,
    outcome: 'wasted',
    testedLetters: [],
    testedCandidatesCount: 0,
    distinctOutcomes: 1,
    worstCaseRemaining: total,
    remainingTotal: total,
    feedback: `${guess} doesn't test any of the missing letters (${drill.trapLetters.join(', ')}). Try a word like ${drill.recommendedProbe} to check several missing letters at once.`,
    recommendedProbe: drill.recommendedProbe,
  };
}
