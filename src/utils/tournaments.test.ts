import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_PLAYER_PROFILE } from '../data/mockData';
import {
  TOURNAMENT_UNLOCK_ELO,
  createCustomTournament,
  isTournamentUnlocked,
  joinTournamentForUser,
  recordTournamentMatchResult,
} from './tournaments';

test('isTournamentUnlocked enforces placements completion and 1200+ Elo gate', () => {
  assert.equal(
    isTournamentUnlocked({
      ...INITIAL_PLAYER_PROFILE,
      placementMatchesPlayed: 2,
      elo: 1350,
    }),
    false
  );
  assert.equal(
    isTournamentUnlocked({
      ...INITIAL_PLAYER_PROFILE,
      placementMatchesPlayed: 3,
      elo: TOURNAMENT_UNLOCK_ELO - 1,
    }),
    false
  );
  assert.equal(
    isTournamentUnlocked({
      ...INITIAL_PLAYER_PROFILE,
      placementMatchesPlayed: 3,
      elo: TOURNAMENT_UNLOCK_ELO,
    }),
    true
  );
});

test('createCustomTournament, joinTournamentForUser, and recordTournamentMatchResult update standings', () => {
  const host = {
    ...INITIAL_PLAYER_PROFILE,
    username: 'ArenaHost',
    elo: 1450,
    placementMatchesPlayed: 3,
  };
  const challenger = {
    ...INITIAL_PLAYER_PROFILE,
    username: 'Challenger99',
    elo: 1320,
    placementMatchesPlayed: 3,
  };

  const tour = createCustomTournament({
    title: 'Midnight Sprint Arena',
    format: 'standard',
    wordLength: 5,
    minElo: 1200,
    durationMinutes: 45,
    creator: host,
    nowMs: 1760000000000,
  });

  assert.equal(tour.participants.length, 1);
  assert.equal(tour.participants[0].username, 'ArenaHost');

  const withChallenger = joinTournamentForUser(tour, challenger, 'APEX');
  assert.equal(withChallenger.participants.length, 2);

  const afterWin = recordTournamentMatchResult({
    tournament: withChallenger,
    username: 'Challenger99',
    won: true,
    guessesUsed: 3,
  });

  assert.equal(afterWin.participants[0].username, 'Challenger99');
  assert.equal(afterWin.participants[0].points, 5);
  assert.equal(afterWin.participants[0].wins, 1);
});
