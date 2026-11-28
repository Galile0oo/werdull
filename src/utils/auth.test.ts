import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkUsernameAvailability,
  getReservedUsernames,
  hashLocalPassword,
  normalizeUsername,
  validateUsernameFormat,
} from './auth';

test('normalizeUsername trims leading/trailing spaces and collapses multiple spaces', () => {
  assert.equal(normalizeUsername('  Grand   Master!  '), 'Grand Master!');
  assert.equal(normalizeUsername('Single'), 'Single');
  assert.equal(normalizeUsername('   '), '');
});

test('validateUsernameFormat enforces 3-18 chars, space normalization, and allowed characters', () => {
  assert.equal(validateUsernameFormat('').valid, false);
  assert.equal(validateUsernameFormat('ab').valid, false);
  assert.equal(validateUsernameFormat('  ab  ').valid, false);
  assert.equal(validateUsernameFormat('way_too_long_name19').valid, false);
  assert.equal(validateUsernameFormat('bad@name').valid, false);
  assert.equal(validateUsernameFormat('User😎Name').valid, false);
  assert.equal(validateUsernameFormat('bad$name').valid, false);

  const valid3 = validateUsernameFormat('abc');
  assert.equal(valid3.valid, true);
  assert.equal(valid3.normalized, 'abc');

  const validSpaced = validateUsernameFormat('  Pro   Player_1-2!?.  ');
  assert.equal(validSpaced.valid, true);
  assert.equal(validSpaced.normalized, 'Pro Player_1-2!?.');

  assert.equal(validateUsernameFormat('EighteenCharName18').valid, true);
});

test('checkUsernameAvailability blocks bot and account names case-insensitively across normalized spacing', () => {
  const reserved = getReservedUsernames();
  assert.equal(reserved.has('rusty'), true);
  assert.equal(reserved.has('stockword_engine'), true);
  assert.equal(reserved.has('professor reed'), true);

  const botMatch = checkUsernameAvailability('  Professor   Reed  ', []);
  assert.equal(botMatch.available, false);
  assert.equal(botMatch.error, 'Username is already taken');

  const savedMatch = checkUsernameAvailability('  john   doe!  ', ['John Doe!']);
  assert.equal(savedMatch.available, false);
  assert.equal(savedMatch.error, 'Username is already taken');
  assert.equal(savedMatch.normalized, 'john doe!');

  // Editing own username keeps same name valid even with spacing/case variations
  const selfEdit = checkUsernameAvailability(
    '  John   Doe!  ',
    ['John Doe!'],
    'john doe!'
  );
  assert.equal(selfEdit.valid, true);
  assert.equal(selfEdit.available, true);
  assert.equal(selfEdit.error, null);
  assert.equal(selfEdit.normalized, 'John Doe!');

  const fresh = checkUsernameAvailability('  Alex-V.9?  ', ['John Doe!']);
  assert.equal(fresh.valid, true);
  assert.equal(fresh.available, true);
  assert.equal(fresh.error, null);
  assert.equal(fresh.normalized, 'Alex-V.9?');
});

test('hashLocalPassword produces deterministic non-plaintext token', () => {
  const a = hashLocalPassword('myPass123');
  const b = hashLocalPassword('myPass123');
  const c = hashLocalPassword('otherPass');
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(a.includes('myPass123'), false);
});
