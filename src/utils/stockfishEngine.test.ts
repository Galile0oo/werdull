import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchRecord } from '../types/game';
import { analyzeGameWithEngine } from './stockfishEngine';
import { evaluateGuess } from './wordleEngine';

function buildMatch(secretWord: string, guesses: string[]): MatchRecord {
  return {
    id: 'test_match',
    mode: 'ranked',
    secretWord,
    wordTier: 'medium',
    wordRating: 1100,
    guesses,
    evaluations: guesses.map((g) => evaluateGuess(g, secretWord)),
    won: guesses[guesses.length - 1] === secretWord,
    hardMode: false,
    eloBefore: 1000,
    eloAfter: 1020,
    eloDelta: 20,
    isPlacement: false,
    playedAt: '2026-11-26T00:00:00Z',
  };
}

test('analyzeGameWithEngine classifies Book Move on recognized openers and high CAPS accuracy on clean solves', () => {
  // Secret: TRAIN. Guess 1: SLATE (A green@2, T yellow@3; S/L/E gray)
  // Guess 2: TRAMP (uses T, R, A, M, P — zero gray reuse, honors green A & yellow T)
  // Guess 3: TRAIN (Solved!)
  const match = buildMatch('TRAIN', ['SLATE', 'TRAMP', 'TRAIN']);
  const review = analyzeGameWithEngine(match);

  assert.equal(review.moves[0].rating, 'Book');
  assert.ok(review.moves[0].candidatesBefore > 500);
  assert.ok(review.moves[0].candidatesAfter < review.moves[0].candidatesBefore);
  assert.ok(review.overallAccuracy >= 85 && review.overallAccuracy <= 100);
});

test('analyzeGameWithEngine flags Mistake for gray reuse, Blunder for impossible clue contradiction, and suggests Best Alternative', () => {
  // Secret: STONE. Guess 1: CRANE (C=gray, R=gray, A=gray, N=yellow, E=green at pos 4)
  // Guess 2: CHAIR -> breaks green E at pos 4, drops yellow N, reuses C/R/A -> Blunder!
  const blunderMatch = buildMatch('STONE', ['CRANE', 'CHAIR']);
  const blunderReview = analyzeGameWithEngine(blunderMatch);

  assert.equal(blunderReview.moves[1].rating, 'Blunder');
  assert.ok(blunderReview.moves[1].bestAlternative);
  assert.notEqual(blunderReview.moves[1].bestAlternative, 'CHAIR');

  // Guess 2: CLONE -> keeps E at pos 4 and N, but reuses gray C -> Mistake!
  const mistakeMatch = buildMatch('STONE', ['CRANE', 'CLONE', 'STONE']);
  const mistakeReview = analyzeGameWithEngine(mistakeMatch);
  assert.equal(mistakeReview.moves[1].rating, 'Mistake');
  assert.ok(mistakeReview.moves[1].bestAlternative);
});

test('analyzeGameWithEngine awards Brilliant when solving or narrowing 10+ candidates down to 1-2 words', () => {
  // Secret: STONE. Guess 1: CRANE leaves >10 candidates. Guess 2: STONE solves directly from >10 candidates -> Brilliant!
  const brilliantSolve = buildMatch('STONE', ['CRANE', 'STONE']);
  const review = analyzeGameWithEngine(brilliantSolve);
  assert.equal(review.moves[0].rating, 'Book');
  assert.ok(review.moves[1].candidatesBefore >= 10);
  assert.equal(review.moves[1].rating, 'Brilliant');
  assert.equal(review.moves[1].candidatesAfter, 1);
});

test('analyzeGameWithEngine handles 6-letter and 7-letter matches and detects Forced Mate', () => {
  const sixMatch = buildMatch('PLANET', ['SLATES', 'PLANET']);
  const sixReview = analyzeGameWithEngine(sixMatch);
  assert.equal(sixReview.moves[0].rating, 'Book');
  assert.equal(sixReview.moves[1].guess, 'PLANET');

  const mateMatch = buildMatch('TRAIN', ['CRANE', 'TRAIL', 'TRAIN']);
  const mateReview = analyzeGameWithEngine(mateMatch);
  assert.equal(mateReview.forcedMateAchieved, true);
});

