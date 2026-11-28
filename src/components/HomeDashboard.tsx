import {
  Bot,
  CalendarCheck,
  ChevronRight,
  Cpu,
  Flame,
  Gamepad2,
  Puzzle,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { Club, MatchRecord, PlayerProfile, PlaySubMode } from '../types/game';
import { getTodayDateKey } from '../utils/auth';
import { resolveCountryCode } from '../utils/countryFlags';
import { getUsernameStyle } from '../utils/usernameFonts';
import { getLeagueTier } from '../utils/wordleEngine';
import { Avatar } from './Avatar';
import { CountryFlag } from './CountryFlag';
import { ClubTagBadge, PlayerTag } from './PlayerTag';
import { RankEmblem } from './RankEmblem';

interface HomeDashboardProps {
  profile: PlayerProfile;
  userClub: Club | null;
  matches: MatchRecord[];
  onLaunchPlay: (mode: PlaySubMode, options?: { isDailyChallenge?: boolean }) => void;
  onOpenPuzzles: () => void;
  onOpenProfile: () => void;
  onAnalyzeMatch: (match: MatchRecord) => void;
}

export function HomeDashboard({
  profile,
  userClub,
  matches,
  onLaunchPlay,
  onOpenPuzzles,
  onOpenProfile,
  onAnalyzeMatch,
}: HomeDashboardProps) {
  const isUnrated = profile.placementMatchesPlayed < 3;
  const league = getLeagueTier(profile.elo, isUnrated);
  const losses = Math.max(0, profile.gamesPlayed - profile.gamesWon - profile.draws);
  const winRate =
    profile.gamesPlayed > 0
      ? Math.round((profile.gamesWon / profile.gamesPlayed) * 100)
      : 0;
  const todayKey = getTodayDateKey();
  const dailyDone = profile.dailyChallengeCompletedDate === todayKey;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-20 md:pb-8 space-y-6">
      {/* Welcome / Player Bar */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <Avatar src={profile.avatar} alt={profile.username} sizeClass="w-12 h-12" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <CountryFlag
                code={resolveCountryCode(
                  profile.countryCode,
                  profile.countryFlag,
                  profile.countryName
                )}
                name={profile.countryName}
                size="md"
              />
              <RankEmblem elo={profile.elo} isUnrated={isUnrated} size="sm" />
              <ClubTagBadge tag={userClub?.tag} />
              <PlayerTag tagId={profile.equippedTag} />
              <h1
                style={getUsernameStyle(
                  profile.usernameColor,
                  profile.usernameFont
                )}
                className="font-display font-bold text-xl sm:text-2xl text-[var(--text-primary)] truncate"
              >
                {profile.username}
              </h1>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {isUnrated
                ? `Unrated Calibration (${profile.placementMatchesPlayed}/3 placements completed)`
                : `${league.tier} League · ${profile.elo} Elo`}
              {userClub ? ` · ${userClub.name}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenProfile}
            className="px-3.5 py-2 rounded-lg bg-[var(--bg-elevated)] hover:opacity-90 border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap"
          >
            View Profile
          </button>
          <button
            type="button"
            onClick={() => onLaunchPlay('ranked')}
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
            }}
            className="px-4 py-2 rounded-lg font-semibold text-xs inline-flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Play Ranked</span>
          </button>
        </div>
      </section>

      {/* Quick-Launch Arena Cards */}
      <section aria-label="Quick Launch Modes" className="space-y-3">
        <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
          Quick Play &amp; Training
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Play Ranked */}
          <button
            type="button"
            onClick={() => onLaunchPlay('ranked')}
            className="group p-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-left transition-all flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
              >
                <Trophy className="w-4 h-4" />
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div>
              <div className="font-display font-bold text-sm text-[var(--text-primary)]">
                Play Ranked
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {isUnrated
                  ? `Placement ${profile.placementMatchesPlayed + 1}/3 · 2:00 Clock`
                  : 'Random 5–7 letters · Affects Elo'}
              </div>
            </div>
          </button>

          {/* Daily Rated Challenge */}
          <button
            type="button"
            onClick={() => onLaunchPlay('ranked', { isDailyChallenge: true })}
            className="group p-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-amber-400/60 text-left transition-all flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center">
                <CalendarCheck className="w-4 h-4" />
              </div>
              <span
                className={`text-[11px] font-semibold ${
                  dailyDone ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {dailyDone
                  ? profile.dailyChallengeWon
                    ? `Solved ${profile.dailyChallengeGuesses}/6`
                    : 'Attempted'
                  : 'Ready'}
              </span>
            </div>
            <div>
              <div className="font-display font-bold text-sm text-[var(--text-primary)]">
                Daily Rated Challenge
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {dailyDone
                  ? 'Today’s rated board complete'
                  : `Today’s seeded word · ${todayKey}`}
              </div>
            </div>
          </button>

          {/* Solve Tactical Puzzle */}
          <button
            type="button"
            onClick={onOpenPuzzles}
            className="group p-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-emerald-400/60 text-left transition-all flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center">
                <Puzzle className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
                {profile.puzzleRating} PR
              </span>
            </div>
            <div>
              <div className="font-display font-bold text-sm text-[var(--text-primary)]">
                Solve Tactical Puzzle
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {profile.puzzlesSolved} solved · 5L, 6L &amp; 7L endgames
              </div>
            </div>
          </button>

          {/* Play Bots */}
          <button
            type="button"
            onClick={() => onLaunchPlay('bot')}
            className="group p-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-sky-400/60 text-left transition-all flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:translate-x-0.5 transition-transform" />
            </div>
            <div>
              <div className="font-display font-bold text-sm text-[var(--text-primary)]">
                Play Bots
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                Race 5 personalities from 600 to 2500 Elo
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Live Stats Summary Strip */}
      <section
        aria-label="Live Stats Summary"
        className="grid grid-cols-2 sm:grid-cols-4 gap-3.5"
      >
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs text-[var(--text-secondary)]">Ranked Rating</div>
          <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-1">
            {isUnrated ? 'Unrated' : profile.elo}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {isUnrated
              ? `${profile.placementMatchesPlayed}/3 Placements`
              : `Peak ${profile.peakElo}`}
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs text-[var(--text-secondary)]">Record (W/L/D)</div>
          <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-1">
            {profile.gamesWon}-{losses}-{profile.draws}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {winRate}% overall win rate
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>Current Streak</span>
          </div>
          <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-1">
            {profile.currentStreak}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Best streak: {profile.bestStreak}
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4">
          <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>Blitz &amp; Puzzles</span>
          </div>
          <div className="font-mono tabular-nums font-bold text-2xl text-[var(--text-primary)] mt-1">
            {profile.blitzElo}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Puzzle PR {profile.puzzleRating} · Best Blitz {profile.blitzBestScore}
          </div>
        </div>
      </section>

      {/* Recent Games Table (click row to open Stockfish Game Analysis) */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
              Recent Games
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Click any game row to open full move-by-move CAPS Game Analysis
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
            {matches.length} recorded
          </span>
        </div>

        {matches.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--text-secondary)] bg-[var(--bg-sidebar)] rounded-lg border border-[var(--border-subtle)]">
            No games played on this account yet. Launch a Ranked, Daily, or Bot match above to start building your history.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table
              data-testid="home-recent-games-table"
              className="w-full text-left text-xs border-collapse"
            >
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="py-2 pr-3 font-medium">Mode</th>
                  <th className="py-2 px-3 font-medium">Word</th>
                  <th className="py-2 px-3 font-medium">Result</th>
                  <th className="py-2 px-3 font-medium text-right">Guesses</th>
                  <th className="py-2 px-3 font-medium text-right">Elo</th>
                  <th className="py-2 pl-3 font-medium text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {matches.slice(0, 8).map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => onAnalyzeMatch(m)}
                    className="hover:bg-[var(--bg-elevated)] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 pr-3 text-[var(--text-primary)] font-medium whitespace-nowrap">
                      {m.isDailyChallenge
                        ? 'Daily Rated'
                        : m.mode === 'ranked'
                        ? m.isPlacement
                          ? `Placement ${m.placementStep}`
                          : 'Ranked'
                        : m.mode === 'bot'
                        ? `Vs ${m.botName || 'Bot'}`
                        : 'Casual'}
                      {m.wordLength ? ` · ${m.wordLength}L` : ''}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-[var(--text-primary)]">
                      <div className="flex items-center gap-1.5">
                        <span>{m.secretWord}</span>
                        {(m.hintsUsed || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-sans font-semibold text-amber-300">
                            Assisted
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          m.resigned
                            ? 'text-rose-400'
                            : m.won
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {m.resigned ? 'Gave Up' : m.won ? 'Victory' : 'Defeat'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-[var(--text-secondary)]">
                      {m.guesses.length}/
                      {m.maxGuesses || ((m.wordLength || m.secretWord.length) === 7 ? 7 : 6)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                      {m.mode === 'ranked' && !m.isPlacement ? (
                        <span
                          className={`font-semibold ${
                            m.eloDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {m.eloDelta >= 0 ? `+${m.eloDelta}` : m.eloDelta}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAnalyzeMatch(m);
                        }}
                        aria-label={`Analyze match ${m.secretWord}`}
                        className="px-2.5 py-1 rounded bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 hover:border-[var(--accent)]"
                      >
                        <Cpu className="w-3 h-3 text-emerald-400" />
                        <span>Analyze</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
