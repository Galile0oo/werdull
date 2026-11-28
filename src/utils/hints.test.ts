import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_CASUAL_HINTS, generateProgressiveHint } from './hints';
import { evaluateGuess } from './wordleEngine';

test('generateProgressiveHint generates 4 escalating hint tiers and stops at cap', () => {
  const secret = 'CRANE';
  const guesses = ['SLATE'];
  const evaluations = [evaluateGuess('SLATE', secret)];

  const h1 = generateProgressiveHint({
    secretWord: secret,
    categoryHint: 'Construction lifting machine',
    guesses,
    evaluations,
    currentHintsUsed: 0,
    revealedPositions: [],
  });
  assert.ok(h1);
  assert.equal(h1.tier, 1);
  assert.match(h1.text, /Hint 1 \(Clue\): Construction lifting machine/);

  const h2 = generateProgressiveHint({
    secretWord: secret,
    categoryHint: 'Construction lifting machine',
    guesses,
    evaluations,
    currentHintsUsed: 1,
    revealedPositions: [],
  });
  assert.ok(h2);
  assert.equal(h2.tier, 2);
  assert.match(h2.text, /Hint 2 \(Structure\): 2 vowels/);

  const h3 = generateProgressiveHint({
    secretWord: secret,
    categoryHint: 'Construction lifting machine',
    guesses,
    evaluations,
    currentHintsUsed: 2,
    revealedPositions: [],
  });
  assert.ok(h3);
  assert.equal(h3.tier, 3);
  assert.equal(typeof h3.revealedPosition, 'number');
  assert.match(h3.text, /Hint 3 \(Letter Reveal\): Letter #/);

  const h4 = generateProgressiveHint({
    secretWord: secret,
    categoryHint: 'Construction lifting machine',
    guesses,
    evaluations,
    currentHintsUsed: 3,
    revealedPositions: h3.revealedPosition !== undefined ? [h3.revealedPosition] : [],
  });
  assert.ok(h4);
  assert.equal(h4.tier, 4);
  assert.notEqual(h4.revealedPosition, h3.revealedPosition);

  const h5 = generateProgressiveHint({
    secretWord: secret,
    categoryHint: 'Construction lifting machine',
    guesses,
    evaluations,
    currentHintsUsed: MAX_CASUAL_HINTS,
    revealedPositions: [],
  });
  assert.equal(h5, null);
});
