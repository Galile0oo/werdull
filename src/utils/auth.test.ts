import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkUsernameAvailability,
  getReservedUsernames,
  hashLocalPassword,
  validateUsernameFormat,
} from './auth';

test('validateUsernameFormat enforces 2-16 chars and alphanumeric/underscore rules', () => {
  assert.equal(validateUsernameFormat('').valid, false);
  assert.equal(validateUsernameFormat('a').valid, false);
  assert.equal(validateUsernameFormat('way_too_long_username_17').valid, false);
  assert.equal(validateUsernameFormat('bad name').valid, false);
  assert.equal(validateUsernameFormat('bad!name').valid, false);

  assert.equal(validateUsernameFormat('ab').valid, true);
  assert.equal(validateUsernameFormat('Player_99').valid, true);
  assert.equal(validateUsernameFormat('SixteenCharName1').valid, true);
});

test('checkUsernameAvailability blocks bot and local account names case-insensitively', () => {
  const reserved = getReservedUsernames();
  assert.equal(reserved.has('rusty'), true);
  assert.equal(reserved.has('stockword_engine'), true);

  const botMatch = checkUsernameAvailability('Chloe', []);
  assert.equal(botMatch.available, false);
  assert.equal(botMatch.error, 'Username is already taken');

  const savedMatch = checkUsernameAvailability('tactics_one', ['Tactics_One']);
  assert.equal(savedMatch.available, false);
  assert.equal(savedMatch.error, 'Username is already taken');

  // Editing own username keeps same name valid
  const selfEdit = checkUsernameAvailability(
    'Tactics_One',
    ['Tactics_One'],
    'tactics_one'
  );
  assert.equal(selfEdit.valid, true);
  assert.equal(selfEdit.available, true);
  assert.equal(selfEdit.error, null);

  const fresh = checkUsernameAvailability('FreshChallenger', ['Tactics_One']);
  assert.equal(fresh.valid, true);
  assert.equal(fresh.available, true);
  assert.equal(fresh.error, null);
});

test('hashLocalPassword produces deterministic non-plaintext token', () => {
  const a = hashLocalPassword('myPass123');
  const b = hashLocalPassword('myPass123');
  const c = hashLocalPassword('otherPass');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(a.includes('myPass123'), false);
});
