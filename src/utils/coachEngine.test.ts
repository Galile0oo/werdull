import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeMatch,
  analyzePlayerHabits,
  computeOpenerStats,
  evaluateMatchAccuracy,
  evaluateOpenerWord,
} from './coachEngine';
import { evaluateGuess } from './wordleEngine';
import { MatchRecord } from '../types/game';

test('evaluateOpenerWord ranks CRANE/SLATE highly and flags FUZZY/JAZZY as weak', () => {
  const crane = evaluateOpenerWord('CRANE');
  const slate = evaluateOpenerWord('SLATE');
  const fuzzy = evaluateOpenerWord('FUZZY');
  const jazzy = evaluateOpenerWord('JAZZY');

  assert.equal(crane.grade, 'Optimal');
  assert.equal(slate.grade, 'Optimal');
  assert.ok(crane.score >= 86);
  assert.equal(fuzzy.grade, 'Weak');
  assert.equal(jazzy.grade, 'Weak');
  assert.ok(fuzzy.hasDuplicates);
  assert.ok(fuzzy.rareLetters.includes('Z'));
});

test('analyzeMatch and evaluateMatchAccuracy detect gray letter reuse and rate moves', () => {
  const match: MatchRecord = {
    id: 'm1',
    mode: 'normal',
    secretWord: 'STONE',
    wordTier: 'easy',
    wordRating: 790,
    guesses: ['FUZZY', 'FUDGE', 'STONE'],
    evaluations: [
      evaluateGuess('FUZZY', 'STONE'),
      evaluateGuess('FUDGE', 'STONE'),
      evaluateGuess('STONE', 'STONE'),
    ],
    won: true,
    hardMode: false,
    eloBefore: 1000,
    eloAfter: 1000,
    eloDelta: 0,
    isPlacement: false,
    playedAt: '2026-11-26T10:00:00Z',
  };

  const insight = analyzeMatch(match);
  assert.equal(insight.openerEval.grade, 'Weak');
  assert.equal(insight.grayLetterReuses.length, 1);
  assert.deepEqual(insight.grayLetterReuses[0].letters, ['F', 'U']);

  const habits = analyzePlayerHabits([match]);
  assert.equal(habits.weakOpenersUsed[0].word, 'FUZZY');
  assert.equal(habits.totalGrayReuses, 1);

  const review = evaluateMatchAccuracy(match);
  assert.equal(review.moves.length, 3);
  assert.equal(review.moves[0].rating, 'Inaccuracy');
  assert.equal(review.moves[1].rating, 'Mistake');
  assert.equal(review.moves[2].rating, 'Brilliant');
  assert.ok(review.overallAccuracy > 0 && review.overallAccuracy <= 100);
});

test('computeOpenerStats aggregates games, winRate, avgGuesses, and ranked netElo', () => {
  const m1: MatchRecord = {
    id: 'o1',
    mode: 'ranked',
    secretWord: 'STONE',
    wordTier: 'easy',
    wordRating: 800,
    guesses: ['CRANE', 'STONE'],
    evaluations: [],
    won: true,
    hardMode: false,
    eloBefore: 1200,
    eloAfter: 1218,
    eloDelta: 18,
    isPlacement: false,
    playedAt: '2026-11-26T10:00:00Z',
  };
  const m2: MatchRecord = {
    ...m1,
    id: 'o2',
    guesses: ['CRANE', 'SLATE', 'AUDIO', 'STONE'],
    won: true,
    eloDelta: 12,
  };
  const m3: MatchRecord = {
    ...m1,
    id: 'o3',
    guesses: ['FUZZY', 'JAZZY', 'CRISP', 'BLOND', 'STAVE', 'STONE'],
    won: false,
    eloDelta: -15,
  };

  const stats = computeOpenerStats([m1, m2, m3]);
  assert.equal(stats[0].word, 'CRANE');
  assert.equal(stats[0].games, 2);
  assert.equal(stats[0].wins, 2);
  assert.equal(stats[0].winRate, 100);
  assert.equal(stats[0].avgGuesses, 3);
  assert.equal(stats[0].netElo, 30);

  assert.equal(stats[1].word, 'FUZZY');
  assert.equal(stats[1].winRate, 0);
  assert.equal(stats[1].netElo, -15);
});
