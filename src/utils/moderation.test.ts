import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyModerationPenalty,
  formatRemainingBan,
  isUserBanned,
  scanContentForViolations,
} from './moderation';
import { ModerationState } from '../types/game';

test('scanContentForViolations flags profanity, obfuscated words, and harassment while allowing clean text', () => {
  assert.equal(scanContentForViolations('Great match! Solved CRANE in 3 guesses.').flagged, false);
  assert.equal(scanContentForViolations('What a fucking lucky guess!').flagged, true);
  assert.equal(scanContentForViolations('You are a sh1t player').flagged, true);
  assert.equal(scanContentForViolations('Stop being such a moron').category, 'Harassment');
});

test('applyModerationPenalty escalates warnings (1st/2nd) then 24h, 7d, 30d, 1y bans', () => {
  let state: ModerationState = {
    offenseCount: 0,
    warningsCount: 0,
    banUntilMs: null,
    banLabel: null,
    offenseLog: [],
  };
  const now = 1_700_000_000_000;
  const scan = scanContentForViolations('shit');

  // Offense 1 -> Warning #1, no ban
  state = applyModerationPenalty(state, scan, 'shit', now).nextState;
  assert.equal(state.warningsCount, 1);
  assert.equal(isUserBanned(state, now), false);

  // Offense 2 -> Warning #2, no ban
  state = applyModerationPenalty(state, scan, 'shit', now).nextState;
  assert.equal(state.warningsCount, 2);
  assert.equal(isUserBanned(state, now), false);

  // Offense 3 -> 24h ban
  state = applyModerationPenalty(state, scan, 'shit', now).nextState;
  assert.equal(state.banLabel, '24-Hour Community Ban');
  assert.equal(state.banUntilMs, now + 24 * 3600 * 1000);
  assert.equal(isUserBanned(state, now), true);

  // Offense 4 -> 7d ban
  state = applyModerationPenalty(state, scan, 'shit', now).nextState;
  assert.equal(state.banLabel, '7-Day Community Ban');

  // Offense 5 -> 30d ban
  state = applyModerationPenalty(state, scan, 'shit', now).nextState;
  assert.equal(state.banLabel, '30-Day Community Ban');

  // Offense 6 -> 1y ban
  state = applyModerationPenalty(state, scan, 'shit', now).nextState;
  assert.equal(state.banLabel, '1-Year Community Ban');
  assert.match(formatRemainingBan(state.banUntilMs!, now), /365d/);
});
