import { useEffect } from 'react';
import { MessageSquare, Swords, UserCheck, UserPlus, X } from 'lucide-react';
import { PlayerModalTarget, PlayerProfile } from '../types/game';
import { getSimulatedHeadToHead } from '../utils/auth';
import { resolveCountryCode } from '../utils/countryFlags';
import { getUsernameStyle } from '../utils/usernameFonts';
import { getLeagueTier } from '../utils/wordleEngine';
import { Avatar } from './Avatar';
import { CountryFlag } from './CountryFlag';
import { ClubTagBadge, PlayerTag } from './PlayerTag';
import { RankEmblem } from './RankEmblem';

interface PlayerProfileModalProps {
  target: PlayerModalTarget;
  currentUser: PlayerProfile;
  isFriend: boolean;
  onToggleFriend: (target: PlayerModalTarget) => void;
  onMessagePlayer?: (target: PlayerModalTarget) => void;
  onClose: () => void;
}

export function PlayerProfileModal({
  target,
  currentUser,
  isFriend,
  onToggleFriend,
  onMessagePlayer,
  onClose,
}: PlayerProfileModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const league = getLeagueTier(target.elo, target.isUnrated);
  const currentUnrated = currentUser.placementMatchesPlayed < 3;
  const userWinRate =
    currentUser.gamesPlayed > 0
      ? Math.round((currentUser.gamesWon / currentUser.gamesPlayed) * 100)
      : 0;
  const eloDiff = (currentUnrated ? 1000 : currentUser.elo) - target.elo;
  const h2h = getSimulatedHeadToHead(
    currentUser.username,
    target.username,
    target.elo,
    currentUnrated ? 1000 : currentUser.elo
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${target.username} Profile`}
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar src={target.avatar} alt={target.username} sizeClass="w-14 h-14" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <CountryFlag
                  code={resolveCountryCode(
                    target.countryCode,
                    target.countryFlag,
                    target.countryName
                  )}
                  name={target.countryName}
                  size="sm"
                />
                <RankEmblem elo={target.elo} isUnrated={target.isUnrated} size="sm" />
                <ClubTagBadge tag={target.clubTag} />
                <PlayerTag tagId={target.equippedTag} />
                <h2
                  style={getUsernameStyle(
                    target.usernameColor,
                    target.usernameFont
                  )}
                  className="font-display font-bold text-lg text-[var(--text-primary)] truncate"
                >
                  {target.username}
                </h2>
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                <span className={`font-semibold ${league.colorClass}`}>
                  {league.tier}
                </span>{' '}
                · {target.countryName}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close player modal"
            className="p-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            <div className="text-[11px] text-[var(--text-secondary)]">Elo Rating</div>
            <div className="font-mono tabular-nums font-bold text-lg text-[var(--text-primary)] mt-0.5">
              {target.isUnrated ? 'Unrated' : target.elo}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            <div className="text-[11px] text-[var(--text-secondary)]">Win Rate</div>
            <div className="font-mono tabular-nums font-bold text-lg text-[var(--text-primary)] mt-0.5">
              {target.winRate}%
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]">
            <div className="text-[11px] text-[var(--text-secondary)]">Games</div>
            <div className="font-mono tabular-nums font-bold text-lg text-[var(--text-primary)] mt-0.5">
              {target.gamesPlayed}
            </div>
          </div>
        </div>

        {/* Head-to-Head Comparison */}
        {!target.isCurrentUser && (
          <div className="p-4 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>Head-to-Head Comparison</span>
              </span>
              <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                {h2h.wins}W · {h2h.losses}L · {h2h.draws}D
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg-canvas)]">
                <span className="text-[var(--text-secondary)]">Elo Delta</span>
                <span
                  className={`font-mono font-semibold ${
                    eloDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {eloDiff >= 0 ? `+${eloDiff}` : eloDiff}
                </span>
              </div>
              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[var(--bg-canvas)]">
                <span className="text-[var(--text-secondary)]">Win % Delta</span>
                <span
                  className={`font-mono font-semibold ${
                    userWinRate - target.winRate >= 0
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                  }`}
                >
                  {userWinRate - target.winRate >= 0
                    ? `+${userWinRate - target.winRate}%`
                    : `${userWinRate - target.winRate}%`}
                </span>
              </div>
            </div>
          </div>
        )}

        {!target.isCurrentUser && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onToggleFriend(target)}
              style={
                !isFriend
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                  : undefined
              }
              className={`flex-1 py-2.5 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 whitespace-nowrap ${
                isFriend
                  ? 'bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)]'
                  : ''
              }`}
            >
              {isFriend ? (
                <>
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span>Friends · Remove</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Add Friend</span>
                </>
              )}
            </button>

            {onMessagePlayer && (
              <button
                type="button"
                data-testid="modal-message-player-btn"
                onClick={() => {
                  onMessagePlayer(target);
                  onClose();
                }}
                className="py-2.5 px-4 rounded-lg text-xs font-semibold bg-[var(--bg-sidebar)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <MessageSquare
                  className="w-4 h-4"
                  style={{ color: 'var(--accent)' }}
                />
                <span>Message</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
