import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Delete,
  Flame,
  Lightbulb,
  Puzzle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { TACTICAL_PUZZLES } from '../data/puzzles';
import { PlayerProfile, TacticalPuzzle, ThemeSettings, TileStatus } from '../types/game';
import { playErrorSound, playFlipSound, playKeySound, playWinSound } from '../utils/sound';
import { filterValidCandidates } from '../utils/stockfishEngine';
import { getContrastTextHex } from '../utils/themes';
import { evaluateGuess, getKeyboardStates, isValidGuessWord } from '../utils/wordleEngine';

interface PuzzlesViewProps {
  profile: PlayerProfile;
  theme: ThemeSettings;
  onCompletePuzzle: (payload: {
    puzzle: TacticalPuzzle;
    solved: boolean;
    ratingDelta: number;
  }) => void;
}

const STANDARD_KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACKSPACE'],
];

const SWAPPED_KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['BACKSPACE', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'ENTER'],
];

export function PuzzlesView({
  profile,
  theme,
  onCompletePuzzle,
}: PuzzlesViewProps) {
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [currentGuess, setCurrentGuess] = useState('');
  const [submittedGuess, setSubmittedGuess] = useState<string | null>(null);
  const [submittedEval, setSubmittedEval] = useState<TileStatus[] | null>(null);
  const [outcome, setOutcome] = useState<'solved' | 'failed' | null>(null);
  const [lastDelta, setLastDelta] = useState<number>(0);
  const [showHint, setShowHint] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);

  const puzzle = TACTICAL_PUZZLES[puzzleIdx] || TACTICAL_PUZZLES[0];
  const wordLen = puzzle.wordLength;

  const remainingCandidates = useMemo(() => {
    const list = filterValidCandidates(puzzle.givenGuesses, puzzle.givenEvals);
    if (!list.includes(puzzle.secretWord)) {
      return [puzzle.secretWord, ...list];
    }
    return list;
  }, [puzzle]);

  const keyboardStates = useMemo(
    () =>
      getKeyboardStates(
        submittedGuess ? [...puzzle.givenGuesses, submittedGuess] : puzzle.givenGuesses,
        submittedEval ? [...puzzle.givenEvals, submittedEval] : puzzle.givenEvals
      ),
    [puzzle.givenEvals, puzzle.givenGuesses, submittedEval, submittedGuess]
  );

  const resetCurrentPuzzle = useCallback((nextIdx: number) => {
    setPuzzleIdx(nextIdx);
    setCurrentGuess('');
    setSubmittedGuess(null);
    setSubmittedEval(null);
    setOutcome(null);
    setLastDelta(0);
    setShowHint(false);
    setStatusMessage(null);
    setShaking(false);
  }, []);

  const triggerError = useCallback(
    (msg: string) => {
      playErrorSound(profile.soundEnabled);
      setStatusMessage(msg);
      setShaking(true);
      window.setTimeout(() => setShaking(false), 350);
    },
    [profile.soundEnabled]
  );

  const submitPuzzleMove = useCallback(() => {
    if (outcome !== null) return;
    if (currentGuess.length < wordLen) {
      triggerError(`Enter all ${wordLen} letters`);
      return;
    }
    if (!isValidGuessWord(currentGuess, wordLen)) {
      triggerError('Not in word list');
      return;
    }

    const upper = currentGuess.toUpperCase();
    const ev = evaluateGuess(upper, puzzle.secretWord);
    const isOptimal =
      puzzle.acceptedMoves.includes(upper) || upper === puzzle.secretWord;
    const expected = 1 / (1 + Math.pow(10, (puzzle.rating - profile.puzzleRating) / 400));
    const ratingDelta = isOptimal
      ? Math.max(8, Math.round(28 * (1 - expected)))
      : Math.min(-6, Math.round(24 * (0 - expected)));

    setSubmittedGuess(upper);
    setSubmittedEval(ev);
    setOutcome(isOptimal ? 'solved' : 'failed');
    setLastDelta(ratingDelta);
    setStatusMessage(null);

    if (isOptimal) {
      playWinSound(profile.soundEnabled);
    } else {
      playFlipSound(profile.soundEnabled);
    }

    onCompletePuzzle({
      puzzle,
      solved: isOptimal,
      ratingDelta,
    });
  }, [
    currentGuess,
    onCompletePuzzle,
    outcome,
    profile.puzzleRating,
    profile.soundEnabled,
    puzzle,
    triggerError,
    wordLen,
  ]);

  const handleKeyInput = useCallback(
    (key: string) => {
      if (outcome !== null) return;
      if (key === 'ENTER') {
        submitPuzzleMove();
        return;
      }
      if (key === 'BACKSPACE') {
        if (currentGuess.length > 0) {
          setCurrentGuess((prev) => prev.slice(0, -1));
          setStatusMessage(null);
          playKeySound(profile.soundEnabled);
        }
        return;
      }
      if (/^[A-Z]$/.test(key) && currentGuess.length < wordLen) {
        setCurrentGuess((prev) => prev + key);
        setStatusMessage(null);
        playKeySound(profile.soundEnabled);
      }
    },
    [currentGuess.length, outcome, profile.soundEnabled, submitPuzzleMove, wordLen]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        handleKeyInput('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyInput('BACKSPACE');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKeyInput(e.key.toUpperCase());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyInput]);

  const tileSizeClass =
    wordLen === 7
      ? 'w-[40px] h-[42px] sm:w-[48px] sm:h-[50px] text-lg sm:text-xl'
      : wordLen === 6
      ? 'w-[45px] h-[46px] sm:w-[52px] sm:h-[54px] text-xl'
      : 'w-[50px] h-[50px] sm:w-[56px] sm:h-[56px] text-2xl';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-20 md:pb-8 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h1 className="font-display font-bold text-2xl text-[var(--text-primary)] tracking-tight">
            Tactical Endgame Puzzles
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Find the winning deduction or optimal elimination split from mid-game positions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-mono tabular-nums">
            <span className="text-[var(--text-secondary)]">Puzzle Rating </span>
            <strong
              data-testid="puzzle-rating"
              className="text-[var(--text-primary)] font-bold"
            >
              {profile.puzzleRating}
            </strong>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-mono tabular-nums inline-flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[var(--text-primary)] font-bold">
              {profile.puzzleCurrentStreak}
            </span>
          </div>
        </div>
      </div>

      {/* Puzzle Selector Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TACTICAL_PUZZLES.map((pz, idx) => (
          <button
            key={pz.id}
            type="button"
            onClick={() => resetCurrentPuzzle(idx)}
            style={
              idx === puzzleIdx
                ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                : undefined
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors ${
              idx === puzzleIdx
                ? 'border-transparent'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            #{idx + 1} · {pz.wordLength}L ({pz.rating})
          </button>
        ))}
      </div>

      {/* Main Puzzle Board + Tactical Briefing */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="flex flex-col items-center">
          <div className="h-7 mb-2 flex items-center justify-center">
            {statusMessage && (
              <div
                role="status"
                aria-live="polite"
                className="px-3.5 py-1 rounded-md bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-semibold"
              >
                {statusMessage}
              </div>
            )}
          </div>

          <div
            data-testid="puzzle-board"
            className="space-y-1.5 select-none"
            aria-label="Tactical Puzzle Board"
          >
            {/* Pre-populated clue rows */}
            {puzzle.givenGuesses.map((guess, rIdx) => (
              <div
                key={`given_${rIdx}`}
                style={{ gridTemplateColumns: `repeat(${wordLen}, minmax(0, 1fr))` }}
                className="grid gap-1.5"
              >
                {guess.split('').map((ch, cIdx) => {
                  const st = puzzle.givenEvals[rIdx][cIdx];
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
                      className={`${tileSizeClass} rounded-md border-2 flex items-center justify-center font-mono font-bold uppercase`}
                    >
                      {ch}
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Active Move Row */}
            <div
              style={{ gridTemplateColumns: `repeat(${wordLen}, minmax(0, 1fr))` }}
              className={`grid gap-1.5 ${shaking ? 'animate-row-shake' : ''}`}
            >
              {Array.from({ length: wordLen }).map((_, cIdx) => {
                const displayWord = submittedGuess || currentGuess;
                const ch = displayWord[cIdx] || '';
                const st: TileStatus = submittedEval
                  ? submittedEval[cIdx]
                  : ch
                  ? 'tbd'
                  : 'empty';

                let bg = 'var(--bg-sidebar)';
                let border = 'var(--accent)';
                let fg = 'var(--text-primary)';

                if (st === 'empty') {
                  border = 'var(--accent)';
                } else if (st === 'tbd') {
                  bg = 'var(--bg-elevated)';
                  border = 'var(--text-primary)';
                } else if (st === 'correct') {
                  bg = theme.correctHex;
                  border = theme.correctHex;
                  fg = getContrastTextHex(bg);
                } else if (st === 'present') {
                  bg = theme.presentHex;
                  border = theme.presentHex;
                  fg = getContrastTextHex(bg);
                } else {
                  bg = theme.absentHex;
                  border = theme.absentHex;
                  fg = getContrastTextHex(bg);
                }

                return (
                  <div
                    key={cIdx}
                    style={{ backgroundColor: bg, borderColor: border, color: fg }}
                    className={`${tileSizeClass} rounded-md border-2 flex items-center justify-center font-mono font-bold uppercase`}
                  >
                    {ch}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Keyboard */}
          <div
            className="w-full max-w-[500px] mt-5 space-y-1.5 select-none"
            role="group"
            aria-label="Puzzle Keyboard"
          >
            {(profile.swapEnterBackspace
              ? SWAPPED_KEYBOARD_ROWS
              : STANDARD_KEYBOARD_ROWS
            ).map((row, rIdx) => (
              <div key={rIdx} className="flex items-center justify-center gap-1 sm:gap-1.5">
                {row.map((key) => {
                  const isAction = key === 'ENTER' || key === 'BACKSPACE';
                  const keyStatus = keyboardStates[key];
                  let styleObj: Record<string, string> = {
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  };
                  if (keyStatus === 'correct') {
                    styleObj = {
                      backgroundColor: theme.correctHex,
                      borderColor: theme.correctHex,
                      color: getContrastTextHex(theme.correctHex),
                    };
                  } else if (keyStatus === 'present') {
                    styleObj = {
                      backgroundColor: theme.presentHex,
                      borderColor: theme.presentHex,
                      color: getContrastTextHex(theme.presentHex),
                    };
                  } else if (keyStatus === 'absent') {
                    styleObj = {
                      backgroundColor: 'var(--bg-sidebar)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)',
                    };
                  }
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleKeyInput(key)}
                      style={styleObj}
                      aria-label={key === 'BACKSPACE' ? 'Backspace' : key}
                      className={`h-11 ${
                        isAction
                          ? 'px-2.5 sm:px-3.5 text-xs font-semibold min-w-[52px] sm:min-w-[64px]'
                          : 'flex-1 max-w-[42px] text-sm font-mono font-bold'
                      } rounded-md border flex items-center justify-center`}
                    >
                      {key === 'BACKSPACE' ? <Delete className="w-4 h-4" /> : key}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Right Tactical Card */}
        <aside className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                <Puzzle className="w-3.5 h-3.5" />
                <span>
                  Puzzle #{puzzleIdx + 1} · {wordLen}-Letter Endgame
                </span>
              </div>
              <h2 className="font-display font-bold text-lg text-[var(--text-primary)] mt-1">
                {puzzle.title}
              </h2>
            </div>
            <span className="font-mono tabular-nums text-xs font-bold px-2 py-1 rounded bg-[var(--bg-sidebar)] text-[var(--text-primary)]">
              {puzzle.rating}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-[var(--bg-sidebar)]">
              <div className="text-[var(--text-secondary)]">Valid Candidates</div>
              <div className="font-mono tabular-nums font-bold text-base text-[var(--text-primary)] mt-0.5">
                {remainingCandidates.length}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[var(--bg-sidebar)]">
              <div className="text-[var(--text-secondary)]">Puzzles Solved</div>
              <div className="font-mono tabular-nums font-bold text-base text-[var(--text-primary)] mt-0.5">
                {profile.puzzlesSolved}
              </div>
            </div>
          </div>

          {!outcome ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Analyze the revealed clues above and submit the single best winning guess or elimination probe.
              </p>

              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="w-full py-2 px-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 hover:opacity-90"
              >
                <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                <span>{showHint ? 'Hide Tactical Hint' : 'Show Tactical Hint'}</span>
              </button>

              {showHint && (
                <div className="p-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] leading-relaxed">
                  {puzzle.hint}
                </div>
              )}
            </div>
          ) : (
            <div
              data-testid="puzzle-outcome"
              className="pt-3 border-t border-[var(--border-subtle)] space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {outcome === 'solved' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-400" />
                  )}
                  <span
                    className={`font-display font-bold text-base ${
                      outcome === 'solved' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {outcome === 'solved' ? 'Best Move Found!' : 'Missed Best Move'}
                  </span>
                </div>
                <span
                  className={`font-mono tabular-nums text-xs font-bold ${
                    lastDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {lastDelta >= 0 ? `+${lastDelta}` : lastDelta} Puzzle Elo
                </span>
              </div>

              <div className="p-3 rounded-lg bg-[var(--bg-sidebar)] space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Engine Best Move:</span>
                  <strong className="font-mono text-sm" style={{ color: 'var(--accent)' }}>
                    {puzzle.bestMove}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--text-secondary)]">Target Word:</span>
                  <strong className="font-mono text-sm text-[var(--text-primary)]">
                    {puzzle.secretWord}
                  </strong>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {puzzle.explanation}
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => resetCurrentPuzzle(puzzleIdx)}
                  className="py-2 px-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    resetCurrentPuzzle((puzzleIdx + 1) % TACTICAL_PUZZLES.length)
                  }
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                  className="py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                >
                  <span>Next Puzzle</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
