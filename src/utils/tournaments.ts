import {
  PlayerProfile,
  Tournament,
  TournamentFormat,
  TournamentParticipant,
  WordLength,
} from '../types/game';
import { resolveCountryCode } from './countryFlags';

export const TOURNAMENT_UNLOCK_ELO = 1200;

export function isTournamentUnlocked(profile: PlayerProfile): boolean {
  return profile.placementMatchesPlayed >= 3 && profile.elo >= TOURNAMENT_UNLOCK_ELO;
}

export function sortTournamentStandings(
  participants: TournamentParticipant[]
): TournamentParticipant[] {
  return participants.slice().sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.elo - a.elo;
  });
}

export function joinTournamentForUser(
  tournament: Tournament,
  profile: PlayerProfile,
  clubTag?: string | null
): Tournament {
  const already = tournament.participants.some(
    (p) => p.username.toLowerCase() === profile.username.toLowerCase()
  );
  if (already) return tournament;

  const participant: TournamentParticipant = {
    id: `part_user_${profile.username}`,
    username: profile.username,
    countryCode: resolveCountryCode(
      profile.countryCode,
      profile.countryFlag,
      profile.countryName
    ),
    elo: profile.elo,
    equippedTag: profile.equippedTag,
    clubTag: clubTag || null,
    usernameColor: profile.usernameColor,
    usernameFont: profile.usernameFont,
    points: 0,
    wins: 0,
    gamesPlayed: 0,
    streak: 0,
    isCurrentUser: true,
  };

  return {
    ...tournament,
    participants: sortTournamentStandings([...tournament.participants, participant]),
  };
}

export function recordTournamentMatchResult(params: {
  tournament: Tournament;
  username: string;
  won: boolean;
  guessesUsed: number;
}): Tournament {
  const { tournament, username, won, guessesUsed } = params;
  const nextParticipants = tournament.participants.map((p) => {
    if (p.username.toLowerCase() !== username.toLowerCase()) {
      return p;
    }
    const nextStreak = won ? p.streak + 1 : 0;
    const basePts = won ? Math.max(2, 8 - guessesUsed) : 0;
    const streakBonus = won && nextStreak >= 2 ? 2 : 0;
    return {
      ...p,
      points: p.points + basePts + streakBonus,
      wins: p.wins + (won ? 1 : 0),
      gamesPlayed: p.gamesPlayed + 1,
      streak: nextStreak,
    };
  });

  return {
    ...tournament,
    participants: sortTournamentStandings(nextParticipants),
  };
}

export function createCustomTournament(params: {
  title: string;
  format: TournamentFormat;
  wordLength: WordLength;
  minElo: number;
  durationMinutes: number;
  creator: PlayerProfile;
  clubTag?: string | null;
  nowMs?: number;
}): Tournament {
  const now = params.nowMs ?? Date.now();
  const creatorParticipant: TournamentParticipant = {
    id: `part_user_${params.creator.username}`,
    username: params.creator.username,
    countryCode: resolveCountryCode(
      params.creator.countryCode,
      params.creator.countryFlag,
      params.creator.countryName
    ),
    elo: params.creator.elo,
    equippedTag: params.creator.equippedTag,
    clubTag: params.clubTag || null,
    usernameColor: params.creator.usernameColor,
    usernameFont: params.creator.usernameFont,
    points: 0,
    wins: 0,
    gamesPlayed: 0,
    streak: 0,
    isCurrentUser: true,
  };

  return {
    id: `tour_${now}_${Math.random().toString(36).slice(2, 5)}`,
    title: params.title.trim(),
    format: params.format,
    wordLength: params.wordLength,
    minElo: Math.max(1200, params.minElo),
    durationMinutes: params.durationMinutes,
    endsAtMs: now + params.durationMinutes * 60 * 1000,
    createdBy: params.creator.username,
    status: 'active',
    participants: [creatorParticipant],
  };
}
