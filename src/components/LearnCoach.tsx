import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Crosshair,
  Lightbulb,
} from 'lucide-react';
import { MatchRecord, ThemeSettings } from '../types/game';
import { computeOpenerStats } from '../utils/coachEngine';
import { getContrastTextHex } from '../utils/themes';
import {
  TRAP_DRILLS,
  TrapProbeEvaluation,
  evaluateTrapProbeGuess,
} from '../utils/trapTrainer';

interface LearnCoachProps {
  matches: MatchRecord[];
  theme: ThemeSettings;
  focusedMatchId: string | null;
}

type LearnSubTab = 'guide' | 'traps' | 'openers';

const GUIDE_CARDS = [
  {
    id: 'guide_starting',
    step: '01',
    title: 'Best Starting Strategy',
    summary:
      'Start with a word made of 5 different, common letters like R, S, T, L, N, E, A, and O. These letters appear in most everyday words, so your first guess immediately narrows down what could be hidden.',
    tip: 'Avoid starting words with repeated letters (like EERIE) or rare letters (like J, Q, X, Z) on Turn 1.',
    examples: ['CRANE', 'SLATE', 'STARE'],
  },
  {
    id: 'guide_gray',
    step: '02',
    title: 'Never Waste Guesses on Gray Letters',
    summary:
      'Once a letter turns gray, it is completely out of the puzzle. Before typing your next word, glance at the dark gray keys on your keyboard and build your new guess strictly from the remaining unguessed or colored letters.',
    tip: 'Right-click any unguessed key on the Werdull keyboard to cross it out while thinking through options.',
    examples: ['PILOT', 'SOUND', 'CRUMB'],
  },
  {
    id: 'guide_yellow',
    step: '03',
    title: 'Moving Yellow Letters',
    summary:
      'A yellow tile tells you two things: that letter belongs in the word, and it does NOT belong in that column. Always slide yellow letters into fresh spots while pairing them with brand-new letters you have not tested yet.',
    tip: 'Each guess should both test a new home for your yellow letters and check 2–3 new consonants.',
    examples: ['TRAIN', 'ROUND', 'CHEST'],
  },
  {
    id: 'guide_patterns',
    step: '04',
    title: 'Spotting Word Patterns & Endings',
    summary:
      'As letters fill in, look for common building blocks like -ER, -ED, -ING, -LY, TH-, CH-, and SH-. If you still have open spots after ruling out most letters, check whether a letter you already found appears twice (like SPEED or GLASS).',
    tip: 'In 6- and 7-letter games, spotting endings like -ING or -ED early often locks multiple green tiles at once.',
    examples: ['THING', 'SHOUT', 'PLANET'],
  },
];

export function LearnCoach({ matches, theme, focusedMatchId }: LearnCoachProps) {
  const [subTab, setSubTab] = useState<LearnSubTab>('guide');

  // Simple Trap Practice state
  const [selectedDrillId, setSelectedDrillId] = useState<string>(
    TRAP_DRILLS[0].id
  );
  const [trapInput, setTrapInput] = useState('');
  const [trapEval, setTrapEval] = useState<TrapProbeEvaluation | null>(null);
  const [showDrillHint, setShowDrillHint] = useState(false);

  useEffect(() => {
    if (focusedMatchId) {
      setSubTab('openers');
    }
  }, [focusedMatchId]);

  const openerStats = useMemo(() => computeOpenerStats(matches), [matches]);

  const activeDrill = useMemo(
    () => TRAP_DRILLS.find((d) => d.id === selectedDrillId) || TRAP_DRILLS[0],
    [selectedDrillId]
  );

  const handleSelectDrill = (drillId: string) => {
    setSelectedDrillId(drillId);
    setTrapInput('');
    setTrapEval(null);
    setShowDrillHint(false);
  };

  const handleSubmitTrapProbe = (e: FormEvent) => {
    e.preventDefault();
    const res = evaluateTrapProbeGuess(activeDrill, trapInput);
    setTrapEval(res);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-20 md:pb-8 space-y-6">
      {/* Header + 3 Clean Sub-Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
            Learn Werdull
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Practical deduction tips, simple trap practice, and your starting word track record
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Learn Sections"
          className="inline-flex flex-wrap items-center p-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg self-start"
        >
          <button
            type="button"
            role="tab"
            data-testid="learn-tab-guide"
            aria-selected={subTab === 'guide'}
            onClick={() => setSubTab('guide')}
            style={
              subTab === 'guide'
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }
                : undefined
            }
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              subTab === 'guide'
                ? ''
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>How to Get Better</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="learn-tab-traps"
            aria-selected={subTab === 'traps'}
            onClick={() => setSubTab('traps')}
            style={
              subTab === 'traps'
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }
                : undefined
            }
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              subTab === 'traps'
                ? ''
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Simple Trap Practice</span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="learn-tab-openers"
            aria-selected={subTab === 'openers'}
            onClick={() => setSubTab('openers')}
            style={
              subTab === 'openers'
                ? {
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }
                : undefined
            }
            className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
              subTab === 'openers'
                ? ''
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>My Starting Words</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: How to Get Better (Word-Thinking Guide) */}
      {subTab === 'guide' && (
        <div
          data-testid="learn-guide-panel"
          className="grid grid-cols-1 md:grid-cols-2 gap-5"
        >
          {GUIDE_CARDS.map((card) => (
            <article
              key={card.id}
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="font-mono font-bold text-xs uppercase tracking-wider"
                    style={{ color: 'var(--accent)' }}
                  >
                    Tip {card.step}
                  </span>
                </div>

                <h2 className="font-display font-bold text-lg text-[var(--text-primary)]">
                  {card.title}
                </h2>

                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {card.summary}
                </p>

                <div className="p-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] leading-relaxed flex items-start gap-2">
                  <Lightbulb
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--accent)' }}
                  />
                  <span>{card.tip}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[var(--text-muted)] mr-1">
                  Examples:
                </span>
                {card.examples.map((word) => (
                  <span
                    key={word}
                    className="px-2 py-0.5 rounded bg-[var(--bg-elevated)] font-mono text-xs font-bold text-[var(--text-primary)]"
                  >
                    {word}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* SUB-TAB 2: Simple Trap Practice */}
      {subTab === 'traps' && (
        <div data-testid="trap-trainer-panel" className="space-y-5">
          {/* Drill Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {TRAP_DRILLS.map((drill) => {
              const selected = drill.id === activeDrill.id;
              return (
                <button
                  key={drill.id}
                  type="button"
                  data-testid={`trap-select-${drill.id}`}
                  onClick={() => handleSelectDrill(drill.id)}
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--accent)',
                          color: 'var(--accent-text)',
                          borderColor: 'var(--accent)',
                        }
                      : undefined
                  }
                  className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-bold transition-colors ${
                    selected
                      ? ''
                      : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {drill.familyLabel}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-6 items-start">
            {/* Standard Wordle Board Showing Near-Complete Word */}
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 flex flex-col items-center space-y-3">
              <div className="w-full flex items-center justify-between gap-4">
                <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                  {activeDrill.familyLabel}
                </span>
                <span className="text-xs font-semibold text-amber-400">
                  2 guesses left
                </span>
              </div>

              <div className="grid grid-rows-6 gap-1.5 select-none">
                {activeDrill.givenGuesses.map((guess, rIdx) => {
                  const rowEval = activeDrill.givenEvals[rIdx] || [];
                  return (
                    <div key={rIdx} className="grid grid-cols-5 gap-1.5">
                      {guess.split('').map((ch, cIdx) => {
                        const st = rowEval[cIdx];
                        const bg =
                          st === 'correct'
                            ? theme.correctHex
                            : st === 'present'
                            ? theme.presentHex
                            : theme.absentHex;
                        return (
                          <div
                            key={cIdx}
                            style={{
                              backgroundColor: bg,
                              borderColor: bg,
                              color: getContrastTextHex(bg),
                            }}
                            className="w-11 h-11 rounded-md border-2 font-mono font-bold text-lg flex items-center justify-center"
                          >
                            {ch}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}

                {/* Row 5: Player's Test Word */}
                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: 5 }).map((_, cIdx) => {
                    const typed = trapInput.trim().toUpperCase()[cIdx] || '';
                    return (
                      <div
                        key={cIdx}
                        style={{
                          borderColor: 'var(--accent)',
                          backgroundColor: 'var(--bg-elevated)',
                        }}
                        className="w-11 h-11 rounded-md border-2 font-mono font-bold text-lg text-[var(--text-primary)] flex items-center justify-center"
                      >
                        {typed || '?'}
                      </div>
                    );
                  })}
                </div>

                {/* Row 6: Final Guess */}
                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: 5 }).map((_, cIdx) => (
                    <div
                      key={cIdx}
                      className="w-11 h-11 rounded-md border-2 border-[var(--border-subtle)] bg-[var(--bg-sidebar)] font-mono font-bold text-sm text-[var(--text-muted)] flex items-center justify-center"
                    >
                      ·
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Plain-English Prompt & Instant Feedback */}
            <section className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
              <div>
                <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
                  {activeDrill.title}
                </h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                  Don&apos;t guess blindly! Type a word that tests as many missing starting letters as possible in one turn.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] space-y-2">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Possible Answers Left ({activeDrill.remainingCandidates.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeDrill.remainingCandidates.map((cand) => (
                    <span
                      key={cand}
                      className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono text-xs font-bold text-[var(--text-primary)]"
                    >
                      {cand}
                    </span>
                  ))}
                </div>
              </div>

              <form
                onSubmit={handleSubmitTrapProbe}
                className="flex flex-wrap items-end gap-2.5"
              >
                <div className="flex-1 min-w-[180px]">
                  <label
                    htmlFor="trap-probe-input"
                    className="block text-xs font-medium text-[var(--text-secondary)] mb-1"
                  >
                    Your 5-Letter Test Word
                  </label>
                  <input
                    id="trap-probe-input"
                    data-testid="trap-probe-input"
                    type="text"
                    maxLength={5}
                    value={trapInput}
                    onChange={(e) =>
                      setTrapInput(
                        e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase()
                      )
                    }
                    placeholder="e.g. PLUMB"
                    className="w-full px-3 py-2 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono font-bold text-base tracking-widest uppercase text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <button
                  type="submit"
                  data-testid="trap-probe-submit"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                  className="px-4 py-2.5 rounded-lg text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                >
                  Check Word
                </button>
                <button
                  type="button"
                  onClick={() => setShowDrillHint((v) => !v)}
                  className="px-3 py-2.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
                >
                  {showDrillHint ? 'Hide Hint' : 'Show Example'}
                </button>
              </form>

              {showDrillHint && (
                <div className="p-3.5 rounded-xl bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] space-y-1.5">
                  <div>
                    Try a word like{' '}
                    <button
                      type="button"
                      onClick={() => setTrapInput(activeDrill.recommendedProbe)}
                      style={{ color: 'var(--accent)' }}
                      className="font-mono font-bold hover:underline"
                    >
                      {activeDrill.recommendedProbe}
                    </button>
                  </div>
                  <p className="leading-relaxed">{activeDrill.explanation}</p>
                </div>
              )}

              {trapEval && (
                <div
                  data-testid="trap-probe-result"
                  role="status"
                  className={`p-4 rounded-xl border space-y-2 ${
                    trapEval.passed
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-[var(--text-primary)]'
                      : 'bg-amber-500/15 border-amber-500/50 text-[var(--text-primary)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold">
                      {trapEval.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-amber-400" />
                      )}
                      <span>
                        {trapEval.outcome === 'optimal'
                          ? 'Great Choice!'
                          : trapEval.outcome === 'good'
                          ? 'Solid Choice'
                          : trapEval.outcome === 'gamble'
                          ? 'Too Risky'
                          : trapEval.outcome === 'wasted'
                          ? 'Did Not Narrow It Down'
                          : 'Try Another Word'}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed opacity-95">
                    {trapEval.feedback}
                  </p>

                  {trapEval.passed && (
                    <p className="text-[11px] opacity-85 pt-1 border-t border-white/10">
                      {activeDrill.explanation}
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: My Starting Words */}
      {subTab === 'openers' && (
        <section
          data-testid="opener-winrate-tracker"
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <h2 className="font-display font-semibold text-lg text-[var(--text-primary)]">
                My Starting Words
              </h2>
            </div>
            <span className="text-xs text-[var(--text-secondary)]">
              Your most-used opening words, games played, and win rate
            </span>
          </div>

          {openerStats.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              Play a few matches first and your favorite starting words will show up here with their win rates.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="py-2.5 pr-3 font-medium">Starting Word</th>
                    <th className="py-2.5 px-3 font-medium text-right">
                      Games Played
                    </th>
                    <th className="py-2.5 px-3 font-medium text-right">Wins</th>
                    <th className="py-2.5 pl-3 font-medium text-right">
                      Win Rate
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {openerStats.slice(0, 15).map((row) => (
                    <tr
                      key={row.word}
                      className="hover:bg-[var(--bg-elevated)]/50"
                    >
                      <td className="py-2.5 pr-3 font-mono font-bold text-[var(--text-primary)]">
                        {row.word}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--text-primary)]">
                        {row.games}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                        {row.wins}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-bold text-emerald-400">
                        {row.winRate}%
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
