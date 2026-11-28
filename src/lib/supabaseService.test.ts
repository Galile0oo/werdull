import test from 'node:test';
import assert from 'node:assert/strict';
import { toWerdullAuthEmail } from './supabase';
import {
  bannerIdToGradientName,
  clearSessionBoard,
  gradientNameToBannerId,
  loadSessionBoard,
  mapClubRowToClub,
  mapCommunityRowToPost,
  mapSupabaseRowToStoredAccount,
  saveSessionBoard,
} from './supabaseService';
import { ActiveGameSession } from '../types/game';
import { StoredAccountData } from '../utils/auth';

test('toWerdullAuthEmail converts usernames to @werdull.app and preserves emails', () => {
  assert.equal(toWerdullAuthEmail('TacticsPro_9'), 'tacticspro_9@werdull.app');
  assert.equal(toWerdullAuthEmail('  GrandMaster '), 'grandmaster@werdull.app');
  assert.equal(toWerdullAuthEmail('Player@Example.COM'), 'player@example.com');
});

test('bannerIdToGradientName and gradientNameToBannerId round-trip plain color names', () => {
  assert.equal(bannerIdToGradientName('obsidian-grid'), 'Slate');
  assert.equal(bannerIdToGradientName('emerald-arena'), 'Emerald');
  assert.equal(gradientNameToBannerId('Slate'), 'obsidian-grid');
  assert.equal(gradientNameToBannerId('crimson'), 'crimson-master');
  assert.equal(gradientNameToBannerId('unknown'), 'obsidian-grid');
});

test('mapSupabaseRowToStoredAccount maps profiles columns accurately', () => {
  const mapped = mapSupabaseRowToStoredAccount(
    {
      id: 'user-123',
      username: 'LexMaster',
      country: 'GB',
      elo: 1420,
      puzzle_elo: 1380,
      wins: 12,
      losses: 4,
      bio: 'Endgame specialist',
      title: 'CM',
      username_color: '#81B64C',
      banner_gradient: 'Emerald',
      avatar_url: 'https://example.com/a.png',
    },
    { isCurrentUser: true, metadata: { placementMatchesPlayed: 3 } }
  );

  assert.equal(mapped.id, 'user-123');
  assert.equal(mapped.username, 'LexMaster');
  assert.equal(mapped.profile.countryCode, 'GB');
  assert.equal(mapped.profile.elo, 1420);
  assert.equal(mapped.profile.puzzleRating, 1380);
  assert.equal(mapped.profile.gamesWon, 12);
  assert.equal(mapped.profile.gamesPlayed, 16);
  assert.equal(mapped.profile.bio, 'Endgame specialist');
  assert.equal(mapped.profile.equippedTag, 'CM');
  assert.equal(mapped.profile.usernameColor, '#81B64C');
  assert.equal(mapped.profile.bannerId, 'emerald-arena');
  assert.equal(mapped.profile.avatar, 'https://example.com/a.png');
  assert.equal(mapped.profile.placementMatchesPlayed, 3);
});

test('mapCommunityRowToPost and mapClubRowToClub handle flexible Supabase rows', () => {
  const author = mapSupabaseRowToStoredAccount({
    id: 'u1',
    username: 'SolverOne',
    country: 'CA',
    elo: 1510,
    wins: 8,
    losses: 2,
    club_id: 'c1',
  });
  const profilesById = new Map<string, StoredAccountData>([['u1', author]]);
  const clubTags = new Map<string, string>([['c1', 'ENDG']]);

  const club = mapClubRowToClub({
    id: 'c1',
    name: 'Endgame Guild',
    tag: 'endg',
    emblem: 'shield',
    color: '#38BDF8',
    description: 'Pure deduction.',
  });
  assert.equal(club.tag, 'ENDG');
  assert.equal(club.emblemId, 'shield');
  assert.equal(club.colorHex, '#38BDF8');

  const post = mapCommunityRowToPost(
    {
      id: 'm1',
      user_id: 'u1',
      message: 'Solved in 3 guesses!',
      likes: 4,
    },
    profilesById,
    clubTags
  );
  assert.equal(post.authorName, 'SolverOne');
  assert.equal(post.authorClubTag, 'ENDG');
  assert.equal(post.caption, 'Solved in 3 guesses!');
  assert.equal(post.likes, 4);
});

test('sessionStorage board helpers scope activeGame per userId and clear cleanly', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  try {
    const sampleBoard: ActiveGameSession = {
      gameId: 'g1',
      format: 'standard',
      rated: true,
      wordLength: 5,
      lengthPref: 5,
      hardMode: false,
      targetToken: { cipherHex: '00', salt: 'aa' },
      targetTier: 'easy',
      targetRating: 1200,
      targetHint: 'Test hint',
      guesses: ['CRANE'],
      evaluations: [['absent', 'correct', 'present', 'absent', 'absent']],
      currentGuess: 'BR',
      hintsUsed: 0,
      hintMessages: [],
      revealedPositions: [],
      tabSwitchCount: 0,
      showFairPlayBanner: false,
      startedAtMs: 1000,
      rankedSecondsLeft: 110,
      blitzActive: false,
      blitzSecondsLeft: 180,
      blitzLives: 3,
      blitzScore: 0,
      blitzLog: [],
      completedMatch: null,
      blitzSummary: null,
    };

    saveSessionBoard('user-A', sampleBoard, 'play');
    const restoredA = loadSessionBoard('user-A');
    assert.equal(restoredA.activeGame?.gameId, 'g1');
    assert.equal(restoredA.activeGame?.currentGuess, 'BR');
    assert.equal(restoredA.activeTab, 'play');

    const restoredB = loadSessionBoard('user-B');
    assert.equal(restoredB.activeGame, null);

    clearSessionBoard();
    assert.equal(loadSessionBoard('user-A').activeGame, null);
  } finally {
    (globalThis as { window?: unknown }).window = prevWindow;
  }
});
