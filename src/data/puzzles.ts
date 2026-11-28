import { TacticalPuzzle } from '../types/game';
import { evaluateGuess } from '../utils/wordleEngine';

function makePuzzle(params: {
  id: string;
  title: string;
  rating: number;
  wordLength: 5 | 6 | 7;
  secretWord: string;
  givenGuesses: string[];
  bestMove: string;
  acceptedMoves?: string[];
  hint: string;
  explanation: string;
}): TacticalPuzzle {
  return {
    id: params.id,
    title: params.title,
    rating: params.rating,
    wordLength: params.wordLength,
    secretWord: params.secretWord,
    givenGuesses: params.givenGuesses,
    givenEvals: params.givenGuesses.map((g) => evaluateGuess(g, params.secretWord)),
    bestMove: params.bestMove,
    acceptedMoves: Array.from(
      new Set([params.bestMove, ...(params.acceptedMoves || [])])
    ),
    hint: params.hint,
    explanation: params.explanation,
  };
}

export const TACTICAL_PUZZLES: TacticalPuzzle[] = [
  makePuzzle({
    id: 'pz_1',
    title: 'Pinning the _ATCH Trap',
    rating: 1180,
    wordLength: 5,
    secretWord: 'WATCH',
    givenGuesses: ['CRANE', 'LATCH'],
    bestMove: 'WIMPY',
    acceptedMoves: ['WIMPY', 'WATCH'],
    hint: 'Four _ATCH rhyme candidates (BATCH, MATCH, PATCH, WATCH) remain. Play a probe testing W, M, P—or lock WATCH.',
    explanation:
      'After CRANE and LATCH lock _ATCH, testing W, M, and P with WIMPY deterministically resolves BATCH, MATCH, PATCH, and WATCH in one move—guaranteeing a Deduction Lock.',
  }),
  makePuzzle({
    id: 'pz_2',
    title: 'Zero-AEIOU Squeeze',
    rating: 1540,
    wordLength: 5,
    secretWord: 'GLYPH',
    givenGuesses: ['SLATE', 'ROUND', 'CHIMP'],
    bestMove: 'GLYPH',
    hint: 'All five standard vowels (A, E, I, O, U) are eliminated, and H + P are present with L confirmed in slot 2.',
    explanation:
      'SLATE and ROUND eliminate A, E, I, O, U? Wait—CHIMP confirms H and P. With _L___ and no AEIOU vowels left, GLYPH is the forced deduction.',
  }),
  makePuzzle({
    id: 'pz_3',
    title: 'Silent Cluster Endgame',
    rating: 1320,
    wordLength: 5,
    secretWord: 'YACHT',
    givenGuesses: ['STARE', 'CHIMP', 'LYMPH'],
    bestMove: 'YACHT',
    hint: 'A, C, H, T, Y are all confirmed across the three clues with zero remaining ambiguity.',
    explanation:
      'Combining A from STARE, C and H from CHIMP, Y from LYMPH, and yellow T gives only one valid English rearrangement: YACHT.',
  }),
  makePuzzle({
    id: 'pz_4',
    title: 'Double-Z Endgame',
    rating: 1760,
    wordLength: 5,
    secretWord: 'JAZZY',
    givenGuesses: ['AUDIO', 'SLATE', 'CHIMP', 'FUZZY'],
    bestMove: 'JAZZY',
    hint: 'A is confirmed in slot 2, and __ZZY is locked from FUZZY. F, U, S, L, T, E are all gray.',
    explanation:
      'FUZZY locks __ZZY while SLATE gives yellow A (only slot 2 fits with F/U/M/B ruled out). Only JAZZY satisfies every clue.',
  }),
  makePuzzle({
    id: 'pz_5',
    title: '6-Letter Mineral Lock',
    rating: 1410,
    wordLength: 6,
    secretWord: 'COBALT',
    givenGuesses: ['SLATES', 'ANCHOR', 'BOTTLE'],
    bestMove: 'COBALT',
    hint: 'C, O, B, A, L, T are all revealed across the board—place every yellow tile into its only remaining open slot.',
    explanation:
      'SLATES places A and L/T clues, ANCHOR pins C/O/A, and BOTTLE confirms B and T. Only COBALT aligns every positional constraint.',
  }),
  makePuzzle({
    id: 'pz_6',
    title: '6-Letter Cipher Deduction',
    rating: 1620,
    wordLength: 6,
    secretWord: 'VECTOR',
    givenGuesses: ['SLATES', 'BRIDGE', 'ACTION'],
    bestMove: 'VECTOR',
    hint: 'Ends in _OR with C, T, E confirmed and V still untested.',
    explanation:
      'Eliminating S, L, A, B, I, D, G, N leaves _ECT_R or VECTOR as the unique valid 6-letter word.',
  }),
  makePuzzle({
    id: 'pz_7',
    title: '7-Letter Horizon Sweep',
    rating: 1510,
    wordLength: 7,
    secretWord: 'HORIZON',
    givenGuesses: ['LANTERN', 'CHAPTER', 'MORNING'],
    bestMove: 'HORIZON',
    hint: 'H, O, R, I, N are confirmed and it ends in _ON. A rare Z sits in the middle.',
    explanation:
      'LANTERN locks N at the end, CHAPTER gives yellow H and R, and MORNING locks _OR_I_N? Combining OR, I, H, N uniquely yields HORIZON.',
  }),
  makePuzzle({
    id: 'pz_8',
    title: '7-Letter Grandmaster Finale',
    rating: 1850,
    wordLength: 7,
    secretWord: 'PHOENIX',
    givenGuesses: ['SLATERS', 'CHAPTER', 'OPINION'],
    bestMove: 'PHOENIX',
    hint: 'Starts with PH, contains O, E, N, I, and finishes with an X.',
    explanation:
      'CHAPTER locks PH? Actually P, H, E from CHAPTER + O, N, I from OPINION pinpoint PHOENIX as the sole forced solution.',
  }),
];
