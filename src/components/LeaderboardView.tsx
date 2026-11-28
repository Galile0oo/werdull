import { useMemo, useState } from 'react';
import { Search, Shield, Trophy, UserCheck } from 'lucide-react';
import {
  Club,
  LeaderboardEntry,
  LeagueTier,
  PlayerModalTarget,
  PlayerProfile,
} from '../types/game';
import { StoredAccountData } from '../utils/auth';
import { resolveCountryCode } from '../utils/countryFlags';
import { getUsernameStyle } from '../utils/usernameFonts';
import { getLeagueTier } from '../utils/wordleEngine';
import { Avatar } from './Avatar';
import { CountryFlag } from './CountryFlag';
import { ClubEmblemIcon, ClubTagBadge, PlayerTag } from './PlayerTag';
import { RankEmblem } from './RankEmblem';

interface LeaderboardViewProps {
  profile: PlayerProfile;
  accounts: StoredAccountData[];
  clubs: Club[];
  userClub: Club | null;
  friendUsernames: Set<string>;
  onSelectClubTab: () => void;
  onSelectPlayer: (target: PlayerModalTarget) => void;
}

const TIER_FILTERS: ('All' | LeagueTier)[] = [
  'All',
  'Grandmaster',
  'Master',
  'Diamond',
  'Platinum',
  'Gold',
  'Silver',
  'Bronze',
  'Unrated',
];

export function LeaderboardView({
  profile,
  accounts,
  clubs,
  userClub,
  friendUsernames,
  onSelectClubTab,
  onSelectPlayer,
}: LeaderboardViewProps) {
  const [viewMode, setViewMode] = useState<'players' | 'clubs'>('players');
  const [tierFilter, setTierFilter] = useState<'All' | LeagueTier>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const rankedPlayers = useMemo<LeaderboardEntry[]>(() => {
    const clubMap = new Map(clubs.map((c) => [c.id, c.tag]));
    const rows: LeaderboardEntry[] = accounts.map((acc) => {
      const p = acc.profile;
      const isAccUnrated = p.placementMatchesPlayed < 3;
      const wr =
        p.gamesPlayed > 0 ? Math.round((p.gamesWon / p.gamesPlayed) * 100) : 0;
      const isCurrent =
        p.username.toLowerCase() === profile.username.toLowerCase();
      return {
        id: acc.id,
        username: p.username,
        avatar: p.avatar,
        countryCode: resolveCountryCode(p.countryCode, p.countryFlag, p.countryName),
        countryFlag: p.countryFlag,
        countryName: p.countryName,
        elo: p.elo,
        isUnrated: isAccUnrated,
        equippedTag: p.equippedTag,
        clubTag: p.clubId ? clubMap.get(p.clubId) || null : null,
        usernameColor: p.usernameColor,
        usernameFont: p.usernameFont,
        winRate: wr,
        winStreak: p.currentRankedStreak,
        gamesPlayed: p.gamesPlayed,
        isCurrentUser: isCurrent,
      };
    });

    if (!rows.some((r) => r.isCurrentUser)) {
      const isCurrentUnrated = profile.placementMatchesPlayed < 3;
      const wr =
        profile.gamesPlayed > 0
          ? Math.round((profile.gamesWon / profile.gamesPlayed) * 100)
          : 0;
      rows.push({
        id: 'current_user',
        username: profile.username,
        avatar: profile.avatar,
        countryCode: resolveCountryCode(
          profile.countryCode,
          profile.countryFlag,
          profile.countryName
        ),
        countryFlag: profile.countryFlag,
        countryName: profile.countryName,
        elo: profile.elo,
        isUnrated: isCurrentUnrated,
        equippedTag: profile.equippedTag,
        clubTag: userClub?.tag || null,
        usernameColor: profile.usernameColor,
        usernameFont: profile.usernameFont,
        winRate: wr,
        winStreak: profile.currentRankedStreak,
        gamesPlayed: profile.gamesPlayed,
        isCurrentUser: true,
      });
    }

    return rows.sort((a, b) => {
      if (a.isUnrated && !b.isUnrated) return 1;
      if (!a.isUnrated && b.isUnrated) return -1;
      return b.elo - a.elo;
    });
  }, [accounts, clubs, profile, userClub?.tag]);

  const ratedPlayersCount = useMemo(
    () => rankedPlayers.filter((p) => !p.isUnrated).length,
    [rankedPlayers]
  );

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let ratedIndex = 0;
    return rankedPlayers
      .map((entry) => {
        const globalRank = entry.isUnrated ? null : ++ratedIndex;
        return { entry, globalRank };
      })
      .filter(({ entry }) => {
        if (tierFilter !== 'All') {
          const t = getLeagueTier(entry.elo, entry.isUnrated).tier;
          if (t !== tierFilter) return false;
        }
        if (q) {
          const hay = `${entry.username} ${entry.clubTag || ''} ${entry.countryName}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [rankedPlayers, searchQuery, tierFilter]);

  const rankedClubs = useMemo(() => {
    return clubs
      .map((club) => {
        const members = accounts.filter((a) => a.profile.clubId === club.id);
        const memberCount = members.length;
        const combinedElo = members.reduce(
          (sum, m) =>
            sum + (m.profile.placementMatchesPlayed < 3 ? 1000 : m.profile.elo),
          0
        );
        const avgElo = memberCount > 0 ? Math.round(combinedElo / memberCount) : 0;
        const isMember = userClub?.id === club.id;
        return { club, memberCount, combinedElo, avgElo, isMember };
      })
      .sort((a, b) => b.combinedElo - a.combinedElo);
  }, [accounts, clubs, userClub?.id]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-20 md:pb-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
            Global Rankings
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Real registered player accounts only · Click any player to view stats and add friends
          </p>
        </div>

        <div
          role="group"
          aria-label="Leaderboard View"
          className="flex items-center p-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg"
        >
          <button
            type="button"
            onClick={() => setViewMode('players')}
            style={
              viewMode === 'players'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                : undefined
            }
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              viewMode === 'players'
                ? ''
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Global Players</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('clubs')}
            style={
              viewMode === 'clubs'
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                : undefined
            }
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              viewMode === 'clubs'
                ? ''
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Top Clubs</span>
          </button>
        </div>
      </div>

      {viewMode === 'players' ? (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {TIER_FILTERS.map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  style={
                    tierFilter === tier
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                      : undefined
                  }
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                    tierFilter === tier
                      ? 'font-semibold'
                      : 'bg-[var(--bg-sidebar)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-56 shrink-0">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <label htmlFor="leaderboard-search" className="sr-only">
                Search players or club tags
              </label>
              <input
                id="leaderboard-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search player or [TAG]..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table
              data-testid="global-leaderboard-table"
              className="w-full text-left text-xs border-collapse"
            >
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="py-2 pr-3 font-medium w-12">Rank</th>
                  <th className="py-2 px-3 font-medium">Player</th>
                  <th className="py-2 px-3 font-medium">Tier</th>
                  <th className="py-2 px-3 font-medium text-right">Win %</th>
                  <th className="py-2 px-3 font-medium text-right">Streak</th>
                  <th className="py-2 px-3 font-medium text-right hidden sm:table-cell">Games</th>
                  <th className="py-2 pl-3 font-medium text-right">Elo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredPlayers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-6 text-center text-xs text-[var(--text-muted)]"
                    >
                      No registered players match this tier or search filter.
                    </td>
                  </tr>
                ) : (
                  filteredPlayers.map(({ entry, globalRank }) => {
                    const entryLeague = getLeagueTier(entry.elo, entry.isUnrated);
                    const isFriend = friendUsernames.has(entry.username.toLowerCase());
                    return (
                      <tr
                        key={entry.id}
                        onClick={() => {
                          if (!entry.isCurrentUser) {
                            onSelectPlayer(entry);
                          }
                        }}
                        className={`${
                          entry.isCurrentUser
                            ? 'bg-[var(--bg-elevated)] font-semibold'
                            : 'hover:bg-[var(--bg-elevated)]/65 cursor-pointer transition-colors'
                        }`}
                      >
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-[var(--text-secondary)]">
                          {globalRank === null ? '—' : `#${globalRank}`}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2 min-w-[200px]">
                            <Avatar
                              src={entry.avatar}
                              alt={entry.username}
                              sizeClass="w-7 h-7"
                            />
                            <RankEmblem
                              elo={entry.elo}
                              isUnrated={entry.isUnrated}
                              size="sm"
                            />
                            <CountryFlag
                              code={resolveCountryCode(
                                entry.countryCode,
                                entry.countryFlag,
                                entry.countryName
                              )}
                              name={entry.countryName}
                              size="sm"
                            />
                            <ClubTagBadge tag={entry.clubTag} />
                            <PlayerTag tagId={entry.equippedTag} />
                            <button
                              type="button"
                              disabled={entry.isCurrentUser}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!entry.isCurrentUser) onSelectPlayer(entry);
                              }}
                              className={`text-left truncate ${
                                entry.isCurrentUser
                                  ? 'text-[var(--text-primary)] cursor-default'
                                  : 'text-[var(--text-primary)] hover:underline'
                              }`}
                            >
                              <span
                                style={getUsernameStyle(
                                  entry.usernameColor,
                                  entry.usernameFont
                                )}
                              >
                                {entry.username}
                              </span>
                              {entry.isCurrentUser && (
                                <span className="ml-1 text-xs font-sans font-normal text-[var(--text-muted)]">
                                  (You)
                                </span>
                              )}
                            </button>
                            {isFriend && (
                              <UserCheck
                                className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                                aria-label="Friend"
                              />
                            )}
                          </div>
                        </td>
                        <td className={`py-2.5 px-3 font-medium ${entryLeague.colorClass}`}>
                          {entryLeague.tier}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                          {entry.winRate}%
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                          {entry.winStreak}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-right text-[var(--text-secondary)] hidden sm:table-cell">
                          {entry.gamesPlayed}
                        </td>
                        <td className="py-2.5 pl-3 font-mono tabular-nums text-right font-bold text-[var(--text-primary)]">
                          {entry.isUnrated ? 'Unrated' : entry.elo}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {(rankedPlayers.length <= 1 || ratedPlayersCount <= 1) && (
            <div
              data-testid="leaderboard-empty-note"
              className="p-3.5 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] text-center"
            >
              No other rated players yet—create another account or share Werdull to compete!
            </div>
          )}
        </section>
      ) : (
        <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                Top Clubs by Combined Elo
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Found or join a club in the Clubs tab to compete for team standings
              </p>
            </div>
            <button
              type="button"
              onClick={onSelectClubTab}
              className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:opacity-90"
            >
              Manage My Club
            </button>
          </div>

          {rankedClubs.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)] bg-[var(--bg-sidebar)] rounded-lg border border-[var(--border-subtle)]">
              No clubs have been created yet. Open the Clubs tab to found the first Werdull clan!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table
                data-testid="clubs-leaderboard-table"
                className="w-full text-left text-xs border-collapse"
              >
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="py-2 pr-3 font-medium w-12">Rank</th>
                    <th className="py-2 px-3 font-medium">Club</th>
                    <th className="py-2 px-3 font-medium text-right">Members</th>
                    <th className="py-2 px-3 font-medium text-right">Avg Elo</th>
                    <th className="py-2 pl-3 font-medium text-right">Combined Elo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {rankedClubs.map(({ club, memberCount, combinedElo, avgElo, isMember }, idx) => (
                    <tr
                      key={club.id}
                      className={isMember ? 'bg-[var(--bg-elevated)] font-semibold' : ''}
                    >
                      <td className="py-3 pr-3 font-mono tabular-nums text-[var(--text-secondary)]">
                        #{idx + 1}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <ClubEmblemIcon
                            emblemId={club.emblemId}
                            colorHex={club.colorHex}
                            sizeClass="w-8 h-8"
                          />
                          <div>
                            <div className="flex items-center gap-1.5 text-[var(--text-primary)] font-semibold">
                              <span>{club.name}</span>
                              <ClubTagBadge tag={club.tag} />
                              {isMember && (
                                <span
                                  className="text-[11px] font-semibold"
                                  style={{ color: 'var(--accent)' }}
                                >
                                  · Your Club
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--text-secondary)] line-clamp-1">
                              {club.description}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                        {memberCount}
                      </td>
                      <td className="py-3 px-3 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                        {avgElo}
                      </td>
                      <td className="py-3 pl-3 font-mono tabular-nums text-right font-bold text-[var(--text-primary)]">
                        {combinedElo.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
