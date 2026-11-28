import test from 'node:test';
import assert from 'node:assert/strict';
import {
  USERNAME_FONT_OPTIONS,
  getUsernameFontFamily,
  getUsernameFontOption,
  getUsernameStyle,
  normalizeUsernameFontId,
} from './usernameFonts';

test('USERNAME_FONT_OPTIONS provides 8 curated readable fonts with default first', () => {
  assert.equal(USERNAME_FONT_OPTIONS.length, 8);
  assert.equal(USERNAME_FONT_OPTIONS[0].id, 'default');
  assert.equal(
    USERNAME_FONT_OPTIONS.every((opt) => opt.id === 'default' || Boolean(opt.cssFamily)),
    true
  );
});

test('normalizeUsernameFontId validates font ids and falls back to default', () => {
  assert.equal(normalizeUsernameFontId('playfair'), 'playfair');
  assert.equal(normalizeUsernameFontId('  ORBITRON  '), 'orbitron');
  assert.equal(normalizeUsernameFontId(null), 'default');
  assert.equal(normalizeUsernameFontId(undefined), 'default');
  assert.equal(normalizeUsernameFontId('comic-sans'), 'default');
});

test('getUsernameFontOption and getUsernameFontFamily resolve font metadata', () => {
  assert.equal(getUsernameFontOption('cinzel').name, 'Cinzel');
  assert.equal(getUsernameFontFamily('default'), undefined);
  assert.match(getUsernameFontFamily('jetbrains') || '', /JetBrains Mono/);
});

test('getUsernameStyle returns combined color and fontFamily cleanly', () => {
  assert.equal(getUsernameStyle(undefined, 'default'), undefined);
  assert.equal(getUsernameStyle('', null), undefined);

  const colorOnly = getUsernameStyle('#81B64C', 'default');
  assert.deepEqual(colorOnly, { color: '#81B64C' });

  const fontOnly = getUsernameStyle(undefined, 'playfair');
  assert.deepEqual(fontOnly, { fontFamily: "'Playfair Display', Georgia, serif" });

  const bebasCombo = getUsernameStyle('#FACC15', 'bebas');
  assert.deepEqual(bebasCombo, {
    color: '#FACC15',
    fontFamily: "'Bebas Neue', sans-serif",
    letterSpacing: '0.03em',
  });
});
