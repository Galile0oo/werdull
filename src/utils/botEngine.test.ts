import test from 'node:test';
import assert from 'node:assert/strict';
import { WORD_BOTS } from '../data/bots';
import { chooseBotNextGuess } from './botEngine';
import {
  createSessionSalt,
  decodeSecretWord,
  encodeSecretWord,
} from './obfuscation';
import { evaluateGuess, isValidGuessWord } from './wordleEngine';

test('obfuscation encode/decode round-trips cleanly and hides plaintext in token', () => {
  const salt = createSessionSalt();
  const token = encodeSecretWord('MYRRH', salt);
  assert.equal(token.cipherHex.includes('MYRRH'), false);
  assert.equal(decodeSecretWord(token), 'MYRRH');
});

test('StockWord Engine bot solves standard words within 6 guesses using valid guesses', () => {
  const engineBot = WORD_BOTS.find((b) => b.skillLevel === 5)!;
  const secret = 'STONE';
  const guesses: string[] = [];
  const evals = [];

  for (let turn = 0; turn < 6; turn++) {
    const guess = chooseBotNextGuess({
      bot: engineBot,
      priorGuesses: guesses,
      priorEvaluations: evals,
      secretWordForPoolInclusion: secret,
      randomFn: () => 0.1,
    });
    assert.equal(isValidGuessWord(guess), true);
    guesses.push(guess);
    evals.push(evaluateGuess(guess, secret));
    if (guess === secret) break;
  }

  assert.equal(guesses[guesses.length - 1], secret);
  assert.ok(guesses.length <= 5);
});
