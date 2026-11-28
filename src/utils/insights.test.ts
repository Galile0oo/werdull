import test from 'node:test';
import assert from 'node:assert/strict';
import { computePlayerInsights } from './insights';
import { MatchRecord } from '../types/game';
import { evaluateGuess } from './wordleEngine';

function makeMatch(overrides: Partial<MatchRecord>): MatchRecord {
  const secret = overrides.secretWord || 'CRANE';
  const guesses = overrides.guesses || ['SLATE', secret];
  const evaluations =
    overrides.evaluations || guesses.map((g) => evaluateGuess(g, secret));
  return {
    id: overrides.id || `m_${secret}`,
    mode: overrides.mode || 'ranked',
    secretWord: secret,
    wordLength: (overrides.wordLength || secret.length) as 5 | 6 | 7,
    wordTier: overrides.wordTier || 'medium',
    wordRating: overrides.wordRating || 1100,
    guesses,
    evaluations,
    won: overrides.won ?? guesses[guesses.length - 1] === secret,
    resigned: overrides.resigned || false,
    hardMode: overrides.hardMode || false,
    eloBefore: 1200,
    eloAfter: 1215,
    eloDelta: 15,
    isPlacement: false,
    playedAt: new Date().toISOString(),
  };
}

test('computePlayerInsights handles empty match history cleanly', () => {
  const res = computePlayerInsights([]);
  assert.equal(res.totalGames, 0);
  assert.equal(res.overallAccuracyPct, 0);
  assert.equal(res.byLength.length, 3);
  assert.deepEqual(res.weaknesses, []);
});

test('computePlayerInsights breaks down 5L, 6L, 7L win rates and detects weaknesses', () => {
  const matches: MatchRecord[] = [
    makeMatch({ id: '1', secretWord: 'CRANE', wordLength: 5, guesses: ['SLATE', 'CRANE'], won: true }),
    makeMatch({
      id: '2',
      secretWord: 'APPLE',
      wordLength: 5,
      guesses: ['SLATE', 'SOUND', 'CRANE', 'WORLD', 'MUSIC', 'BRAIN'],
      won: false,
    }),
    makeMatch({
      id: '3',
      secretWord: 'PLANET',
      wordLength: 6,
      guesses: ['SLATES', 'PLANET'],
      won: true,
    }),
    makeMatch({
      id: '4',
      secretWord: 'PHOENIX',
      wordLength: 7,
      guesses: ['LANTERN', 'PHOENIX'],
      won: true,
    }),
  ];

  const res = computePlayerInsights(matches);
  assert.equal(res.totalGames, 4);
  assert.equal(res.totalWins, 3);
  assert.equal(res.overallWinRate, 75);
  assert.ok(res.overallAccuracyPct > 0);

  const l5 = res.byLength.find((b) => b.length === 5)!;
  const l6 = res.byLength.find((b) => b.length === 6)!;
  const l7 = res.byLength.find((b) => b.length === 7)!;
  assert.equal(l5.games, 2);
  assert.equal(l5.wins, 1);
  assert.equal(l5.winRate, 50);
  assert.equal(l6.winRate, 100);
  assert.equal(l7.winRate, 100);

  assert.ok(res.weaknesses.some((w) => w.id === 'double_letters'));
  assert.ok(res.weaknesses.some((w) => w.id === 'rare_consonants'));
});
