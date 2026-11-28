import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FORCED_MATE_ELO_BONUS,
  calculateEloDelta,
  evaluateAchievements,
  evaluateGuess,
  formatShareText,
  getLeagueTier,
  getMaxGuessesForLength,
  isValidGuessWord,
  pickRandomWordLength,
  resolveWordLength,
  selectWordForPlayer,
  validateHardMode,
} from './wordleEngine';
import { INITIAL_PLAYER_PROFILE } from '../data/mockData';
import { TACTICAL_PUZZLES } from '../data/puzzles';
import { MatchRecord } from '../types/game';

test('evaluateGuess handles 5, 6, and 7-letter words accurately', () => {
  assert.deepEqual(evaluateGuess('PAPER', 'APPLE'), [
    'present',
    'present',
    'correct',
    'present',
    'absent',
  ]);
  assert.deepEqual(evaluateGuess('SLATES', 'PLANET'), [
    'absent',
    'correct',
    'correct',
    'present',
    'correct',
    'absent',
  ]);
  assert.deepEqual(evaluateGuess('LANTERN', 'CRYSTAL'), [
    'present',
    'present',
    'absent',
    'present',
    'absent',
    'present',
    'absent',
  ]);
});

test('isValidGuessWord validates 5, 6, and 7-letter words', () => {
  assert.equal(isValidGuessWord('SLATE', 5), true);
  assert.equal(isValidGuessWord('PLANET', 6), true);
  assert.equal(isValidGuessWord('LANTERN', 7), true);
  assert.equal(isValidGuessWord('ZZZZZZ', 6), false);
});

test('validateHardMode enforces revealed green positions and yellow letters for N-letter words', () => {
  const priorGuesses = ['CRANE'];
  const priorEvals = [evaluateGuess('CRANE', 'TRAIN')];

  assert.equal(validateHardMode('BRAIN', priorGuesses, priorEvals), null);
  assert.match(
    validateHardMode('PLAIN', priorGuesses, priorEvals) || '',
    /Position 2 must be R/
  );
  assert.match(
    validateHardMode('TRAIL', priorGuesses, priorEvals) || '',
    /must include N/
  );
});

test('calculateEloDelta rewards fewer guesses and adds +3 Forced Mate bonus', () => {
  const winBase = calculateEloDelta({
    playerElo: 1200,
    wordRating: 1200,
    won: true,
    guessesUsed: 4,
    isPlacement: false,
    placementIndex: 3,
    forcedMateBonus: false,
  });
  const winForcedMate = calculateEloDelta({
    playerElo: 1200,
    wordRating: 1200,
    won: true,
    guessesUsed: 4,
    isPlacement: false,
    placementIndex: 3,
    forcedMateBonus: true,
  });

  assert.equal(winForcedMate.eloDelta - winBase.eloDelta, FORCED_MATE_ELO_BONUS);

  const winIn2 = calculateEloDelta({
    playerElo: 1200,
    wordRating: 1200,
    won: true,
    guessesUsed: 2,
    isPlacement: false,
    placementIndex: 3,
  });
  const winIn6 = calculateEloDelta({
    playerElo: 1200,
    wordRating: 1200,
    won: true,
    guessesUsed: 6,
    isPlacement: false,
    placementIndex: 3,
  });
  const loss = calculateEloDelta({
    playerElo: 1200,
    wordRating: 1200,
    won: false,
    guessesUsed: 6,
    isPlacement: false,
    placementIndex: 3,
  });

  assert.ok(winIn2.eloDelta > winIn6.eloDelta);
  assert.ok(winIn6.eloDelta >= 2);
  assert.ok(loss.eloDelta < 0);
});

test('resolveWordLength and selectWordForPlayer scale word lengths cleanly', () => {
  assert.equal(resolveWordLength('dynamic', 1100, 3), 5);
  assert.equal(resolveWordLength('dynamic', 1400, 3), 6);
  assert.equal(resolveWordLength('dynamic', 1750, 3), 7);

  const six = selectWordForPlayer({
    mode: 'ranked',
    playerElo: 1400,
    placementMatchesPlayed: 3,
    wordLength: 6,
    randomFn: () => 0,
  });
  const seven = selectWordForPlayer({
    mode: 'ranked',
    playerElo: 1750,
    placementMatchesPlayed: 3,
    wordLength: 7,
    randomFn: () => 0,
  });
  assert.equal(six.word.length, 6);
  assert.equal(seven.word.length, 7);
});

test('getLeagueTier maps all 8 Elo tiers including Unrated', () => {
  assert.equal(getLeagueTier(1000, true).tier, 'Unrated');
  assert.equal(getLeagueTier(850).tier, 'Bronze');
  assert.equal(getLeagueTier(1050).tier, 'Silver');
  assert.equal(getLeagueTier(1250).tier, 'Gold');
  assert.equal(getLeagueTier(1450).tier, 'Platinum');
  assert.equal(getLeagueTier(1750).tier, 'Diamond');
  assert.equal(getLeagueTier(2050).tier, 'Master');
  assert.equal(getLeagueTier(2250).tier, 'Grandmaster');
});

test('evaluateAchievements enforces all 14 rating and milestone unlock criteria', () => {
  assert.deepEqual(evaluateAchievements(INITIAL_PLAYER_PROFILE), []);

  const gmMatch: MatchRecord = {
    id: 'm_gm',
    mode: 'ranked',
    secretWord: 'MYRRH',
    wordLength: 5,
    wordTier: 'grandmaster',
    wordRating: 1980,
    guesses: ['CRANE', 'MYRRH'],
    evaluations: [],
    won: true,
    hardMode: false,
    eloBefore: 2400,
    eloAfter: 2420,
    eloDelta: 20,
    isPlacement: false,
    playedAt: '2026-11-26T12:00:00Z',
  };
  const unlocked = evaluateAchievements(
    {
      ...INITIAL_PLAYER_PROFILE,
      placementMatchesPlayed: 3,
      peakElo: 2420,
      blitzElo: 2050,
      rankedWins: 500,
      gamesWon: 1000,
      heptadRankedWins: 50,
      bestRankedStreak: 25,
      hardModeRankedWins: 100,
    },
    gmMatch
  );

  for (const id of [
    'CM',
    'FM',
    'IM',
    'GM',
    'SGM',
    'TOP_100',
    'TOP_500',
    'CLUB_500',
    'WINS_1000',
    'SNIPER',
    'HEPTAD',
    'BLITZ_DEMON',
    'UNSTOPPABLE',
    'PURIST',
  ] as const) {
    assert.ok(unlocked.includes(id), `Expected ${id} to be unlocked`);
  }
});

test('TACTICAL_PUZZLES entries have consistent clues and valid accepted moves', () => {
  assert.ok(TACTICAL_PUZZLES.length >= 6);
  for (const pz of TACTICAL_PUZZLES) {
    assert.equal(pz.secretWord.length, pz.wordLength);
    assert.equal(pz.bestMove.length, pz.wordLength);
    assert.equal(isValidGuessWord(pz.bestMove, pz.wordLength), true, `Puzzle ${pz.id} bestMove invalid`);
    assert.equal(pz.givenGuesses.length, pz.givenEvals.length);
  }
});

test('formatShareText outputs Gave Up, Deduction Lock +3, and Assisted hints wording', () => {
  const baseMatch: MatchRecord = {
    id: 'sh1',
    mode: 'ranked',
    secretWord: 'STONE',
    wordLength: 5,
    wordTier: 'easy',
    wordRating: 800,
    guesses: ['CRANE'],
    evaluations: [evaluateGuess('CRANE', 'STONE')],
    won: false,
    resigned: true,
    forcedMateBonus: false,
    hardMode: false,
    eloBefore: 1200,
    eloAfter: 1185,
    eloDelta: -15,
    isPlacement: false,
    playedAt: '2026-11-27T10:00:00Z',
  };
  const gaveUpText = formatShareText(baseMatch);
  assert.match(gaveUpText, /Gave Up/);
  assert.doesNotMatch(gaveUpText, /Resign/i);

  const lockText = formatShareText({
    ...baseMatch,
    won: true,
    resigned: false,
    forcedMateBonus: true,
    eloDelta: 21,
  });
  assert.match(lockText, /Deduction Lock \+3/);
  assert.doesNotMatch(lockText, /Forced Mate/i);

  const assistedText = formatShareText({
    ...baseMatch,
    mode: 'normal',
    won: true,
    resigned: false,
    hintsUsed: 2,
  });
  assert.match(assistedText, /Assisted \(2 Hints\)/);

  const sevenLetterWinText = formatShareText({
    ...baseMatch,
    secretWord: 'LANTERN',
    wordLength: 7,
    maxGuesses: 7,
    guesses: ['CRANIES', 'LANTERN'],
    evaluations: [
      evaluateGuess('CRANIES', 'LANTERN'),
      evaluateGuess('LANTERN', 'LANTERN'),
    ],
    won: true,
    resigned: false,
  });
  assert.match(sevenLetterWinText, /2\/7/);
});

test('getMaxGuessesForLength and pickRandomWordLength scale 5-7 letter matches fairly', () => {
  assert.equal(getMaxGuessesForLength(5), 6);
  assert.equal(getMaxGuessesForLength(6), 6);
  assert.equal(getMaxGuessesForLength(7), 7);

  assert.equal(pickRandomWordLength(() => 0.0), 5);
  assert.equal(pickRandomWordLength(() => 0.5), 6);
  assert.equal(pickRandomWordLength(() => 0.99), 7);

  assert.equal(resolveWordLength('random', 1200, 3, () => 0.0), 5);
  assert.equal(resolveWordLength('random', 1200, 3, () => 0.5), 6);
  assert.equal(resolveWordLength('random', 1200, 3, () => 0.95), 7);

  const randomSeven = selectWordForPlayer({
    mode: 'ranked',
    playerElo: 1200,
    placementMatchesPlayed: 3,
    wordLength: 'random',
    randomFn: () => 0.95,
  });
  assert.equal(randomSeven.word.length, 7);

  const winIn7 = calculateEloDelta({
    playerElo: 1200,
    wordRating: 1200,
    won: true,
    guessesUsed: 7,
    isPlacement: false,
    placementIndex: 3,
  });
  assert.ok(winIn7.eloDelta >= 2);
});

