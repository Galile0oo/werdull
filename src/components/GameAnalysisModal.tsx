import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { MatchRecord, ThemeSettings } from '../types/game';
import { analyzeGameWithEngine } from '../utils/stockfishEngine';
import { getContrastTextHex } from '../utils/themes';
import { MoveBadge, getMoveRatingMeta } from './MoveBadge';

interface GameAnalysisModalProps {
  match: MatchRecord;
  theme: ThemeSettings;
  onClose: () => void;
}

export function GameAnalysisModal({
  match,
  theme,
  onClose,
}: GameAnalysisModalProps) {
  const analysis = useMemo(() => analyzeGameWithEngine(match), [match]);
  const [selectedRow, setSelectedRow] = useState<number>(() =>
    Math.max(1, match.guesses.length)
  );

  useEffect(() => {
    setSelectedRow(Math.max(1, match.guesses.length));
  }, [match]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') {
        setSelectedRow((r) => Math.max(1, r - 1));
      }
      if (e.key === 'ArrowRight') {
        setSelectedRow((r) => Math.min(Math.max(1, analysis.moves.length), r + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [analysis.moves.length, onClose]);

  const activeMove =
    analysis.moves.find((m) => m.row === selectedRow) || analysis.moves[0] || null;

  const wordLength = match.wordLength || match.secretWord.length || 5;

  const modeLabel =
    match.mode === 'ranked'
      ? match.isPlacement
        ? `Ranked Placement ${match.placementStep}/3`
        : `Ranked ${wordLength}L Match`
      : match.mode === 'bot'
      ? `Vs ${match.botName || 'Bot'} (${match.botElo || ''})`
      : match.mode === 'blitz'
      ? 'Word Blitz'
      : `Casual ${wordLength}L Match`;

  const funnelSteps = useMemo(() => {
    if (analysis.moves.length === 0) return [];
    const parts = [`${analysis.initialCandidateCount} words`];
    analysis.moves.forEach((m, idx) => {
      const isLastSolved = idx === analysis.moves.length - 1 && match.won;
      parts.push(
        isLastSolved
          ? 'Solved!'
          : `${m.candidatesAfter} word${m.candidatesAfter === 1 ? '' : 's'}`
      );
    });
    return parts;
  }, [analysis.initialCandidateCount, analysis.moves, match.won]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-analysis-title"
      data-testid="game-analysis-modal"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl max-w-4xl w-full p-5 sm:p-6 space-y-5 my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
              <Cpu className="w-4 h-4" />
              <span>Werdull Engine Review · {modeLabel}</span>
            </div>
            <h2
              id="game-analysis-title"
              className="font-display font-bold text-2xl text-[var(--text-primary)] mt-1"
            >
              Target: <span className="font-mono tracking-wider">{match.secretWord}</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] mt-1">
              <span>
                {(() => {
                  const maxTries = match.maxGuesses || ((match.wordLength || match.secretWord.length) === 7 ? 7 : 6);
                  return match.resigned
                    ? 'Gave Up'
                    : match.timedOut
                    ? 'Timed Out (2:00 Shot Clock)'
                    : match.won
                    ? `Solved in ${match.guesses.length}/${maxTries}`
                    : `Out of Guesses (X/${maxTries})`;
                })()}
              </span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{match.wordTier} Word Pool</span>
              {(match.hintsUsed || 0) > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 font-semibold">
                    Assisted ({match.hintsUsed} Hint{match.hintsUsed === 1 ? '' : 's'})
                  </span>
                </>
              )}
              {(analysis.forcedMateAchieved || match.forcedMateBonus) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    data-testid="analysis-forced-mate"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 font-semibold"
                  >
                    <Sparkles className="w-3 h-3" />
                    Deduction Lock (+3 Elo)
                  </span>
                </>
              )}
              {match.tabSwitchCount && match.tabSwitchCount > 0 ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {match.tabSwitchCount} Fair Play Tab-Switch Alert
                    {match.tabSwitchCount > 1 ? 's' : ''}
                  </span>
                </>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] text-[var(--text-secondary)]">
                CAPS Accuracy
              </div>
              <div
                data-testid="analysis-caps-score"
                className="font-mono tabular-nums font-bold text-3xl text-[var(--text-primary)]"
              >
                {analysis.overallAccuracy}%
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Game Analysis"
              className="p-2 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Candidate Narrowing Funnel */}
        {funnelSteps.length > 0 && (
          <div className="p-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]">
            <div className="text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Candidate Funnel
            </div>
            <div
              data-testid="candidate-funnel"
              className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums text-xs text-[var(--text-primary)]"
            >
              {funnelSteps.map((step, i) => (
                <span key={i} className="inline-flex items-center gap-1.5">
                  <span
                    className={
                      i === funnelSteps.length - 1 && match.won
                        ? 'font-bold text-emerald-400'
                        : 'font-semibold'
                    }
                  >
                    {step}
                  </span>
                  {i < funnelSteps.length - 1 && (
                    <span className="text-[var(--text-muted)]">→</span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Main Split: Interactive Replay Board + Move-by-Move Evaluation */}
        <div className="grid grid-cols-1 md:grid-cols-[290px_1fr] gap-6 items-start">
          {/* Left: Replay Board + Stepper */}
          <div className="flex flex-col items-center space-y-3">
            <div
              className="grid grid-rows-6 gap-1.5 select-none"
              aria-label="Replay Wordle Board"
            >
              {Array.from({ length: 6 }).map((_, rowIdx) => {
                const isVisible = rowIdx < selectedRow && rowIdx < match.guesses.length;
                const guess = isVisible ? match.guesses[rowIdx] : '';
                const rowEval = isVisible ? match.evaluations[rowIdx] : null;
                const isSelectedRow = rowIdx + 1 === selectedRow && isVisible;

                return (
                  <div
                    key={rowIdx}
                    style={{
                      gridTemplateColumns: `repeat(${wordLength}, minmax(0, 1fr))`,
                    }}
                    className={`grid gap-1.5 rounded-md ${
                      isSelectedRow ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-surface)]' : ''
                    }`}
                  >
                    {Array.from({ length: wordLength }).map((__, colIdx) => {
                      const ch = guess[colIdx] || '';
                      const st = rowEval ? rowEval[colIdx] : 'empty';
                      let bg = 'var(--bg-sidebar)';
                      let fg = 'var(--text-primary)';
                      let border = 'var(--border-subtle)';
                      if (st === 'correct') {
                        bg = theme.correctHex;
                        border = theme.correctHex;
                        fg = getContrastTextHex(bg);
                      } else if (st === 'present') {
                        bg = theme.presentHex;
                        border = theme.presentHex;
                        fg = getContrastTextHex(bg);
                      } else if (st === 'absent') {
                        bg = theme.absentHex;
                        border = theme.absentHex;
                        fg = getContrastTextHex(bg);
                      }
                      const sizeCls =
                        wordLength === 7
                          ? 'w-9 h-9 text-sm'
                          : wordLength === 6
                          ? 'w-10 h-10 text-base'
                          : 'w-11 h-11 text-lg';
                      return (
                        <div
                          key={colIdx}
                          style={{ backgroundColor: bg, borderColor: border, color: fg }}
                          className={`${sizeCls} rounded border-2 flex items-center justify-center font-mono font-bold uppercase`}
                        >
                          {ch}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {analysis.moves.length > 0 && (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedRow((r) => Math.max(1, r - 1))}
                  disabled={selectedRow <= 1}
                  aria-label="Previous Move"
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <span className="font-mono tabular-nums text-xs text-[var(--text-secondary)] px-2">
                  Turn {selectedRow} / {analysis.moves.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedRow((r) => Math.min(analysis.moves.length, r + 1))
                  }
                  disabled={selectedRow >= analysis.moves.length}
                  aria-label="Next Move"
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-40 inline-flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Right: Move List + Active Move Inspector */}
          <div className="space-y-4">
            {analysis.moves.length === 0 ? (
              <div className="p-6 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-secondary)]">
                No guesses were submitted before this round ended.
              </div>
            ) : (
              <>
                <div className="space-y-1.5" role="list" aria-label="Move Evaluations">
                  {analysis.moves.map((m) => {
                    const isActive = m.row === selectedRow;
                    const meta = getMoveRatingMeta(m.rating);
                    return (
                      <button
                        key={m.row}
                        type="button"
                        onClick={() => setSelectedRow(m.row)}
                        style={
                          isActive
                            ? { borderColor: 'var(--accent)' }
                            : undefined
                        }
                        className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                          isActive
                            ? 'bg-[var(--bg-elevated)]'
                            : 'bg-[var(--bg-sidebar)] border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono tabular-nums text-xs text-[var(--text-muted)] w-4">
                            {m.row}.
                          </span>
                          <span className="font-mono font-bold text-sm tracking-wider text-[var(--text-primary)]">
                            {m.guess}
                          </span>
                          <MoveBadge rating={m.rating} />
                        </div>

                        <div className="flex items-center gap-3 shrink-0 text-xs font-mono tabular-nums">
                          <span className="text-[var(--text-secondary)] hidden sm:inline">
                            {m.candidatesBefore} → {m.candidatesAfter}
                          </span>
                          <span
                            style={{ color: meta.color }}
                            className="font-bold w-9 text-right"
                          >
                            {m.accuracy}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {activeMove && (
                  <div
                    data-testid="active-move-inspector"
                    className="p-4 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-base text-[var(--text-primary)]">
                          Guess {activeMove.row}: {activeMove.guess}
                        </span>
                        <MoveBadge rating={activeMove.rating} />
                      </div>
                      <span className="font-mono tabular-nums text-xs text-[var(--text-secondary)]">
                        {activeMove.eliminationPct}% eliminated ({activeMove.candidatesBefore} →{' '}
                        {activeMove.candidatesAfter} left)
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {activeMove.note}
                    </p>

                    {activeMove.bestAlternative && (
                      <div
                        data-testid="best-alternative-box"
                        className="p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2 text-xs">
                          <Lightbulb
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--accent)' }}
                          />
                          <div>
                            <span className="text-[var(--text-secondary)]">
                              Best Alternative Guess:{' '}
                            </span>
                            <strong
                              style={{ color: 'var(--accent)' }}
                              className="font-mono tracking-wider"
                            >
                              {activeMove.bestAlternative}
                            </strong>
                          </div>
                        </div>
                        {activeMove.bestAlternativeElimPct !== undefined && (
                          <span className="font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
                            ~{activeMove.bestAlternativeElimPct}% expected split
                          </span>
                        )}
                      </div>
                    )}

                    {activeMove.remainingSample.length > 1 && (
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Sample remaining words:{' '}
                        <span className="font-mono text-[var(--text-secondary)]">
                          {activeMove.remainingSample.join(' · ')}
                          {activeMove.candidatesAfter > activeMove.remainingSample.length
                            ? ` (+${activeMove.candidatesAfter - activeMove.remainingSample.length} more)`
                            : ''}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
