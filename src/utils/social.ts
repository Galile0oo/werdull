import { ChatRoom } from '../types/game';
import { normalizeUsername, StoredAccountData } from './auth';

/**
 * Generates a deterministic shareable Friend Code from a user's Supabase UUID.
 */
export function getFriendCode(userId: string): string {
  const cleanHex = userId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const short = (cleanHex.slice(0, 8) || '00000000').padEnd(8, '0');
  return `WRD-${short}`;
}

/**
 * Parses a friend search input that may be either a username (supporting spaces and _ - ! ? . up to 18 chars)
 * or a Friend Code (e.g. WRD-12AB34CD or #12AB34CD).
 */
export function parseFriendSearchQuery(raw: string): {
  normalizedUsername: string;
  isFriendCode: boolean;
  codeHexPrefix: string;
} {
  const trimmed = raw.trim();
  const upper = trimmed.toUpperCase();
  const wrdMatch = upper.match(/^WRD-([A-F0-9]{4,12})$/);
  if (wrdMatch) {
    return {
      normalizedUsername: normalizeUsername(trimmed),
      isFriendCode: true,
      codeHexPrefix: wrdMatch[1],
    };
  }
  const hashMatch = upper.match(/^#([A-F0-9]{4,12})$/);
  if (hashMatch) {
    return {
      normalizedUsername: normalizeUsername(trimmed),
      isFriendCode: true,
      codeHexPrefix: hashMatch[1],
    };
  }
  return {
    normalizedUsername: normalizeUsername(trimmed).slice(0, 18),
    isFriendCode: false,
    codeHexPrefix: '',
  };
}

/**
 * Matches registered player profiles by Friend Code or normalized case-insensitive username.
 */
export function findMatchingProfiles(
  rawQuery: string,
  accounts: StoredAccountData[],
  currentUserId: string
): StoredAccountData[] {
  const parsed = parseFriendSearchQuery(rawQuery);
  if (!parsed.isFriendCode && !parsed.normalizedUsername) {
    return [];
  }

  const queryLower = parsed.normalizedUsername.toLowerCase();

  return accounts
    .filter((acc) => {
      if (acc.id === currentUserId) return false;
      if (parsed.isFriendCode) {
        const accHex = acc.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        return accHex.startsWith(parsed.codeHexPrefix);
      }
      const normName = normalizeUsername(acc.username).toLowerCase();
      return normName.includes(queryLower);
    })
    .sort((a, b) => {
      const aExact = normalizeUsername(a.username).toLowerCase() === queryLower ? 0 : 1;
      const bExact = normalizeUsername(b.username).toLowerCase() === queryLower ? 0 : 1;
      if (aExact !== bExact) return aExact - bExact;
      return b.profile.elo - a.profile.elo;
    });
}

/**
 * Finds an existing 1-on-1 DM room between two users so duplicate DM threads are avoided.
 */
export function findDirectMessageRoom(
  rooms: ChatRoom[],
  userA: string,
  userB: string
): ChatRoom | undefined {
  return rooms.find(
    (room) =>
      !room.isGroup &&
      room.memberIds.length === 2 &&
      room.memberIds.includes(userA) &&
      room.memberIds.includes(userB)
  );
}

/**
 * Resolves the display title for a chat room (other user's name for 1-on-1 DM, or group name).
 */
export function getChatRoomDisplayName(
  room: ChatRoom,
  currentUserId: string,
  profilesById: Map<string, StoredAccountData>
): string {
  if (room.isGroup) {
    return room.name.trim() || 'Group Chat';
  }
  const otherId = room.memberIds.find((id) => id !== currentUserId);
  if (otherId) {
    const other = profilesById.get(otherId);
    if (other?.username) return other.username;
  }
  return room.name.trim() || 'Direct Message';
}
