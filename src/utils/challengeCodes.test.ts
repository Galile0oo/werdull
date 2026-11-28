import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeChallengeCode,
  encodeChallengeCode,
  formatChallengeComparisonText,
  formatDurationClock,
  generateChallengeCode,
} from './challengeCodes';
import { getAnswerPoolByLength } from '../data/words';

test('encodeChallengeCode and decodeChallengeCode roundtrip deterministically for 5L, 6L, 7L', () => {
  for (const len of [5, 6, 7] as const) {
    const pool = getAnswerPoolByLength(len);
    const code = encodeChallengeCode(len, 12);
    assert.equal(code, `WRD-${len}-012`);
    const decoded = decodeChallengeCode(code.toLowerCase());
    assert.equal(decoded.valid, true);
    assert.equal(decoded.wordLength, len);
    assert.equal(decoded.index, 12);
    assert.equal(decoded.wordEntry?.word, pool[12].word);
  }
});

test('decodeChallengeCode rejects malformed or out-of-range codes', () => {
  assert.equal(decodeChallengeCode('').valid, false);
  assert.equal(decodeChallengeCode('ABC-5-001').valid, false);
  assert.equal(decodeChallengeCode('WRD-8-001').valid, false);
  assert.equal(decodeChallengeCode('WRD-5-9999').valid, false);
});

test('generateChallengeCode picks a deterministic pool word with custom randomFn', () => {
  const res = generateChallengeCode(6, () => 0);
  assert.equal(res.code, 'WRD-6-000');
  assert.equal(res.wordEntry.word, getAnswerPoolByLength(6)[0].word);
});

test('formatDurationClock and formatChallengeComparisonText format cleanly', () => {
  assert.equal(formatDurationClock(75000), '1:15');
  const text = formatChallengeComparisonText({
    challengeCode: 'WRD-5-042',
    wordLength: 5,
    won: true,
    guessesUsed: 4,
    durationMs: 65000,
    accuracyPct: 91,
    friendLabel: 'Alex',
    friendGuesses: 5,
    friendTime: '1:40',
    friendAccuracy: 84,
  });
  assert.match(text, /WRD-5-042/);
  assert.match(text, /4\/6/);
  assert.match(text, /1:05/);
  assert.match(text, /91%/);
  assert.match(text, /Alex: 5\/6/);
});
