import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Lock,
  Play,
  Plus,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  PlayerProfile,
  Tournament,
  TournamentFormat,
  WordLength,
} from '../types/game';
import {
  TOURNAMENT_UNLOCK_ELO,
  isTournamentUnlocked,
  sortTournamentStandings,
} from '../utils/tournaments';
import { getUsernameStyle } from '../utils/usernameFonts';
import { CountryFlag } from './CountryFlag';
import { ClubTagBadge, PlayerTag } from './PlayerTag';

interface TournamentsViewProps {
  profile: PlayerProfile;
  tournaments: Tournament[];
  nowMs: number;
  onGoToPlayRanked: () => void;
  onJoinTournament: (tournamentId: string) => void;
  onStartTournamentMatch: (tournament: Tournament) => void;
  onCreateTournament: (payload: {
    title: string;
    format: TournamentFormat;
    wordLength: WordLength;
    minElo: number;
    durationMinutes: number;
  }) => void;
}

function formatRemainingTime(endsAtMs: number, nowMs: number): string {
  const secs = Math.max(0, Math.floor((endsAtMs - nowMs) / 1000));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function TournamentsView({
  profile,
  tournaments,
  nowMs,
  onGoToPlayRanked,
  onJoinTournament,
  onStartTournamentMatch,
  onCreateTournament,
}: TournamentsViewProps) {
  const [selectedId, setSelectedId] = useState<string>(tournaments[0]?.id || '');
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    if (!showCreateModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCreateModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCreateModal]);

  const [title, setTitle] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('standard');
  const [wordLength, setWordLength] = useState<WordLength>(5);
  const [minElo, setMinElo] = useState<number>(1200);
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [formError, setFormError] = useState<string | null>(null);

  const unlocked = isTournamentUnlocked(profile);
  const isUnrated = profile.placementMatchesPlayed < 3;

  const selectedTournament = useMemo(
    () => tournaments.find((t) => t.id === selectedId) || tournaments[0] || null,
    [selectedId, tournaments]
  );

  const standings = useMemo(
    () => (selectedTournament ? sortTournamentStandings(selectedTournament.participants) : []),
    [selectedTournament]
  );

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (clean.length < 4) {
      setFormError('Tournament title must be at least 4 characters.');
      return;
    }
    onCreateTournament({
      title: clean.slice(0, 48),
      format,
      wordLength,
      minElo,
      durationMinutes,
    });
    setTitle('');
    setFormError(null);
    setShowCreateModal(false);
  };

  // Locked Gate below 1200 Elo or Unrated Placements
  if (!unlocked) {
    return (
      <div
        data-testid="tournaments-locked-gate"
        className="max-w-4xl mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-8 space-y-6"
      >
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center mx-auto text-amber-400">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <h1 className="font-display font-bold text-2xl text-[var(--text-primary)]">
              Arena Tournaments Unlock at {TOURNAMENT_UNLOCK_ELO}+ Elo
            </h1>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              {isUnrated
                ? `Complete your 3 Ranked placement matches (${profile.placementMatchesPlayed}/3 done) and reach ${TOURNAMENT_UNLOCK_ELO} Elo to compete in live Arena Swiss & Blitz brackets.`
                : `You are currently at ${profile.elo} Elo. Gain ${
                    TOURNAMENT_UNLOCK_ELO - profile.elo
                  } more Ranked Elo to enter official Arena Tournaments and create custom brackets.`}
            </p>
          </div>

          <div className="max-w-sm mx-auto space-y-1.5 pt-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[var(--text-secondary)]">Unlock Progress</span>
              <span className="text-[var(--text-primary)] font-bold">
                {isUnrated
                  ? `Placement ${profile.placementMatchesPlayed}/3`
                  : `${profile.elo} / ${TOURNAMENT_UNLOCK_ELO} Elo`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-sidebar)] overflow-hidden">
              <div
                style={{
                  width: `${
                    isUnrated
                      ? (profile.placementMatchesPlayed / 3) * 50
                      : Math.min(100, Math.round((profile.elo / TOURNAMENT_UNLOCK_ELO) * 100))
                  }%`,
                  backgroundColor: 'var(--accent)',
                }}
                className="h-full rounded-full transition-all"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onGoToPlayRanked}
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
            }}
            className="px-5 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center gap-2 hover:opacity-90"
          >
            <Swords className="w-4 h-4" />
            <span>Play Ranked Matches</span>
          </button>
        </div>

        {/* Locked Preview of Upcoming Tournaments */}
        <section className="space-y-3 opacity-80">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Active Arena Brackets Preview
          </div>
          {tournaments.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 text-center text-xs text-[var(--text-secondary)]">
              No player-hosted Arena brackets are live right now. Once you reach 1200+ Elo, you can launch custom Swiss &amp; Blitz tournaments here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {tournaments.map((trn) => (
                <div
                  key={trn.id}
                  className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span className="uppercase font-mono">{trn.format} · {trn.wordLength}L</span>
                    <span>{trn.minElo}+ Elo</span>
                  </div>
                  <div className="font-display font-bold text-base text-[var(--text-primary)]">
                    {trn.title}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {trn.participants.length} players competing
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div
      data-testid="tournaments-unlocked-view"
      className="max-w-6xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-8 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
            Arena Tournaments
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Compete in timed 1200+ Elo Swiss and Blitz arenas · Zero bots, pure human standings
          </p>
        </div>

        <button
          type="button"
          data-testid="open-create-tournament-btn"
          onClick={() => setShowCreateModal(true)}
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-text)',
          }}
          className="px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
        >
          <Plus className="w-4 h-4" />
          <span>Create Tournament</span>
        </button>
      </div>

      {tournaments.length === 0 ? (
        <div
          data-testid="tournaments-empty-state"
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-8 text-center space-y-3"
        >
          <Trophy className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
          <div className="font-display font-semibold text-base text-[var(--text-primary)]">
            No active Arena Tournaments yet
          </div>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
            Launch a custom 1200+ Elo Standard or Blitz tournament to compete with other registered players.
          </p>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
          >
            <Plus className="w-4 h-4" />
            <span>Create Tournament</span>
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 items-start">
        {/* Left: Tournament Directory */}
        <section className="space-y-3" data-testid="tournaments-list">
          {tournaments.map((trn) => {
            const isSelected = selectedTournament?.id === trn.id;
            const joined = trn.participants.some((p) => p.isCurrentUser);
            const eligible = profile.elo >= trn.minElo;
            return (
              <div
                key={trn.id}
                className={`bg-[var(--bg-surface)] border rounded-xl p-4 space-y-3 transition-colors ${
                  isSelected
                    ? 'border-[var(--accent)]'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(trn.id)}
                  className="w-full text-left space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-sidebar)] text-[var(--text-secondary)] uppercase">
                      {trn.format} · {trn.wordLength}L
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <Clock className="w-3 h-3" />
                      {formatRemainingTime(trn.endsAtMs, nowMs)}
                    </span>
                  </div>
                  <div className="font-display font-bold text-base text-[var(--text-primary)]">
                    {trn.title}
                  </div>
                  <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span>Min {trn.minElo} Elo</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Users className="w-3.5 h-3.5" />
                      {trn.participants.length}
                    </span>
                  </div>
                </button>

                <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  {joined ? (
                    <button
                      type="button"
                      onClick={() => onStartTournamentMatch(trn)}
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-text)',
                      }}
                      className="w-full py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play Tournament Match</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!eligible}
                      onClick={() => {
                        onJoinTournament(trn.id);
                        setSelectedId(trn.id);
                      }}
                      className="w-full py-2 px-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-45"
                    >
                      {eligible ? 'Join Tournament' : `Requires ${trn.minElo}+ Elo`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* Right: Active Standings & Details */}
        {selectedTournament && (
          <section
            data-testid="tournament-standings-card"
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono text-[var(--accent)]">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>
                    {selectedTournament.format.toUpperCase()} · {selectedTournament.wordLength}-Letter Pool
                  </span>
                </div>
                <h2 className="font-display font-bold text-xl text-[var(--text-primary)] mt-1">
                  {selectedTournament.title}
                </h2>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Hosted by {selectedTournament.createdBy} · Min {selectedTournament.minElo} Elo · Hints Disabled
                </div>
              </div>

              <div className="text-right">
                <div className="text-[11px] text-[var(--text-muted)]">Clock</div>
                <div className="font-mono font-bold text-lg text-emerald-400">
                  {formatRemainingTime(selectedTournament.endsAtMs, nowMs)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="py-2 pr-3 font-medium">#</th>
                    <th className="py-2 px-3 font-medium">Player</th>
                    <th className="py-2 px-3 font-medium text-right">Elo</th>
                    <th className="py-2 px-3 font-medium text-right">W / G</th>
                    <th className="py-2 pl-3 font-medium text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {standings.map((p, idx) => (
                    <tr
                      key={p.id}
                      className={
                        p.isCurrentUser ? 'bg-[var(--bg-elevated)]/70' : ''
                      }
                    >
                      <td className="py-2.5 pr-3 font-mono font-bold text-[var(--text-muted)]">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <CountryFlag code={p.countryCode} size="sm" />
                          <ClubTagBadge tag={p.clubTag} />
                          <PlayerTag tagId={p.equippedTag} />
                          <span
                            className="font-semibold text-[var(--text-primary)]"
                            style={getUsernameStyle(p.usernameColor, p.usernameFont)}
                          >
                            {p.username}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[var(--text-secondary)]">
                        {p.elo}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[var(--text-secondary)]">
                        {p.wins}/{p.gamesPlayed}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono font-bold text-[var(--accent)]">
                        {p.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
      )}

      {/* Create Tournament Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-tournament-title"
          onClick={() => setShowCreateModal(false)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleCreateSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2
                id="create-tournament-title"
                className="font-display font-bold text-lg text-[var(--text-primary)]"
              >
                Create Custom Tournament
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label
                htmlFor="trn-title-input"
                className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5"
              >
                Tournament Name
              </label>
              <input
                id="trn-title-input"
                type="text"
                maxLength={48}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Friday Night Hexad Arena"
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Format
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as TournamentFormat)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                >
                  <option value="standard">Standard (6 Tries)</option>
                  <option value="blitz">Blitz (3-Min Survival)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Word Length
                </label>
                <select
                  value={wordLength}
                  onChange={(e) => setWordLength(Number(e.target.value) as WordLength)}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                >
                  <option value={5}>5-Letter</option>
                  <option value={6}>6-Letter</option>
                  <option value={7}>7-Letter</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Minimum Elo
                </label>
                <select
                  value={minElo}
                  onChange={(e) => setMinElo(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                >
                  <option value={1200}>1200+ Elo</option>
                  <option value={1400}>1400+ Elo</option>
                  <option value={1600}>1600+ Elo</option>
                  <option value={1800}>1800+ Elo</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Duration
                </label>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)]"
                >
                  <option value={15}>15 Minutes</option>
                  <option value={30}>30 Minutes</option>
                  <option value={60}>60 Minutes</option>
                </select>
              </div>
            </div>

            {formError && (
              <div className="text-xs text-rose-400" role="alert">
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold hover:opacity-90"
              >
                Launch Tournament
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
