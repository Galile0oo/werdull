import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findDirectMessageRoom,
  findMatchingProfiles,
  getChatRoomDisplayName,
  getFriendCode,
  parseFriendSearchQuery,
} from './social';
import { mapSupabaseRowToStoredAccount } from '../lib/supabaseService';
import { ChatRoom } from '../types/game';
import { StoredAccountData } from './auth';

test('getFriendCode produces deterministic uppercase WRD-XXXXXXXX codes', () => {
  assert.equal(getFriendCode('a1b2c3d4-e5f6-7890-abcd-ef1234567890'), 'WRD-A1B2C3D4');
  assert.equal(getFriendCode('ab'), 'WRD-AB000000');
});

test('parseFriendSearchQuery handles usernames with spaces/punctuation and Friend Codes', () => {
  const byCode = parseFriendSearchQuery('  wrd-a1b2c3d4 ');
  assert.equal(byCode.isFriendCode, true);
  assert.equal(byCode.codeHexPrefix, 'A1B2C3D4');

  const byHash = parseFriendSearchQuery('#A1B2');
  assert.equal(byHash.isFriendCode, true);
  assert.equal(byHash.codeHexPrefix, 'A1B2');

  const byName = parseFriendSearchQuery('  Pro   Player!  ');
  assert.equal(byName.isFriendCode, false);
  assert.equal(byName.normalizedUsername, 'Pro Player!');
});

test('findMatchingProfiles matches by Friend Code or normalized case-insensitive username excluding self', () => {
  const me = mapSupabaseRowToStoredAccount({
    id: '11111111-aaaa-bbbb-cccc-000000000001',
    username: 'Current User!',
    elo: 1300,
  });
  const alice = mapSupabaseRowToStoredAccount({
    id: 'abcdef12-3456-7890-abcd-000000000002',
    username: 'Pro Solver?',
    elo: 1550,
  });
  const bob = mapSupabaseRowToStoredAccount({
    id: '99998888-7777-6666-5555-000000000003',
    username: 'Solver Two',
    elo: 1400,
  });

  const accounts = [me, alice, bob];

  const byName = findMatchingProfiles('pro   solver?', accounts, me.id);
  assert.equal(byName.length, 1);
  assert.equal(byName[0].id, alice.id);

  const byCode = findMatchingProfiles('WRD-ABCDEF12', accounts, me.id);
  assert.equal(byCode.length, 1);
  assert.equal(byCode[0].id, alice.id);

  // Never returns self
  const selfSearch = findMatchingProfiles('Current User!', accounts, me.id);
  assert.equal(selfSearch.length, 0);
});

test('findDirectMessageRoom and getChatRoomDisplayName resolve 1-on-1 DMs and Group Chats', () => {
  const me = mapSupabaseRowToStoredAccount({
    id: 'u-me',
    username: 'Me',
  });
  const friend = mapSupabaseRowToStoredAccount({
    id: 'u-friend',
    username: 'Alex! Pro',
  });
  const profilesById = new Map<string, StoredAccountData>([
    ['u-me', me],
    ['u-friend', friend],
  ]);

  const rooms: ChatRoom[] = [
    {
      id: 'dm-1',
      name: '',
      isGroup: false,
      memberIds: ['u-me', 'u-friend'],
      createdBy: 'u-me',
      createdAt: '2026-11-28T00:00:00Z',
    },
    {
      id: 'grp-1',
      name: 'Endgame Squad',
      isGroup: true,
      memberIds: ['u-me', 'u-friend', 'u-other'],
      createdBy: 'u-me',
      createdAt: '2026-11-28T00:00:00Z',
    },
  ];

  assert.equal(findDirectMessageRoom(rooms, 'u-me', 'u-friend')?.id, 'dm-1');
  assert.equal(findDirectMessageRoom(rooms, 'u-me', 'u-other'), undefined);

  assert.equal(getChatRoomDisplayName(rooms[0], 'u-me', profilesById), 'Alex! Pro');
  assert.equal(getChatRoomDisplayName(rooms[1], 'u-me', profilesById), 'Endgame Squad');
});
