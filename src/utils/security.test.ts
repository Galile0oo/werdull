import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCurrentTotpCode,
  consumeBackupCode,
  generateBackupCodes,
  generateTotpSecret,
  isValidEmailFormat,
  verifyTotpCode,
} from './security';

test('isValidEmailFormat validates standard emails and rejects invalid strings', () => {
  assert.equal(isValidEmailFormat('player@werdull.gg'), true);
  assert.equal(isValidEmailFormat('  alex.kim+elo@club.org '), true);
  assert.equal(isValidEmailFormat('not-an-email'), false);
  assert.equal(isValidEmailFormat('bad@domain'), false);
  assert.equal(isValidEmailFormat(''), false);
});

test('TOTP secret generation and 6-digit verification succeed within active window', () => {
  const secret = generateTotpSecret(16);
  assert.equal(secret.length, 16);
  assert.match(secret, /^[A-Z2-7]+$/);

  const now = 1760000000000;
  const code = computeCurrentTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, now), true);
  assert.equal(verifyTotpCode(secret, '000000', now), code === '000000');
});

test('generateBackupCodes and consumeBackupCode enforce single-use consumption', () => {
  const codes = generateBackupCodes(6);
  assert.equal(codes.length, 6);
  for (const c of codes) {
    assert.match(c, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  }

  const firstUse = consumeBackupCode(codes, codes[0].toLowerCase());
  assert.equal(firstUse.valid, true);
  assert.equal(firstUse.remaining.length, 5);

  const secondUse = consumeBackupCode(firstUse.remaining, codes[0]);
  assert.equal(secondUse.valid, false);
  assert.equal(secondUse.remaining.length, 5);
});
