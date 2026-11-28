import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Cpu,
  Delete,
  Flag,
  MessageSquare,
  RotateCcw,
  Swords,
  Trophy,
  XCircle,
} from 'lucide-react';
import { WORD_BOTS } from '../data/bots';
import { getAnswerPoolByLength, getWordsByTier } from '../data/words';
import {
  BotPersonality,
  MatchRecord,
  PlayerProfile,
  ThemeSettings,
  TileStatus,
  WordEntry,
  WordLength,
} from '../types/game';
import { chooseBotNextGuess, getBotStepDelayMs } from '../utils/botEngine';
import {
  createSessionSalt,
  decodeSecretWord,
  encodeSecretWord,
  ObfuscatedTarget,
} from '../utils/obfuscation';
import {
  playErrorSound,
  playFlipSound,
  playKeySound,
  playResignSound,
  playWinSound,
} from '../utils/sound';
import { getContrastTextHex } from '../utils/themes';
import {
  evaluateGuess,
  getKeyboardStates,
  getMaxGuessesForLength,
  isValidGuessWord,
} from '../utils/wordleEngine';
import { Avatar } from './Avatar';

interface PlayBotsProps {
  profile: PlayerProfile;
  theme: ThemeSettings;
  embedded?: boolean;
  onCompleteBotMatch: (record: Omit<MatchRecord, 'id' | 'playedAt'>) => MatchRecord;
  onOpenAnalysis: (match: MatchRecord) => void;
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

function pickWordForBot(bot: BotPersonality, wordLength: WordLength): WordEntry {
  const tier =
    bot.elo < 1000 ? 'easy' : bot.elo < 1600 ? 'medium' : 'hard';
  const tierPool = getWordsByTier(tier, wordLength);
  const pool =
    tierPool.length > 0 ? tierPool : getAnswerPoolByLength(wordLength);
  return pool[Math.floor(Math.random() * pool.length) % pool.length];
}

function formatSeconds(ms: number): string {
  const secs = Math.max(0, ms / 1000);
  return `${secs.toFixed(1)}s`;
}

export function PlayBots({
  profile,
  theme,
  embedded = false,
  onCompleteBotMatch,
  onOpenAnalysis,
}: PlayBotsProps) {
  const [wordLength, setWordLength] = useState<WordLength>(5);
  const [selectedBot, setSelectedBot] = useState<BotPersonality>(WORD_BOTS[1]);
  const [raceActive, setRaceActive] = useState(false);

  const [targetMeta, setTargetMeta] = useState<{
    token: ObfuscatedTarget;
    entry: Omit<WordEntry, 'word'>;
    wordLength: WordLength;
  } | null>(null);

  const [playerGuesses, setPlayerGuesses] = useState<string[]>([]);
  const [playerEvals, setPlayerEvals] = useState<TileStatus[][]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [shakingRow, setShakingRow] = useState<number | null>(null);

  const [playerDone, setPlayerDone] = useState(false);
  const [playerWon, setPlayerWon] = useState(false);
  const [playerResigned, setPlayerResigned] = useState(false);
  const [playerTimeMs, setPlayerTimeMs] = useState<number>(0);

  const [botGuesses, setBotGuesses] = useState<string[]>([]);
  const [botEvals, setBotEvals] = useState<TileStatus[][]>([]);
  const [botDone, setBotDone] = useState(false);
  const [botWon, setBotWon] = useState(false);
  const [botTimeMs, setBotTimeMs] = useState<number>(0);

  const [botChat, setBotChat] = useState<string>('');
  const [completedRecord, setCompletedRecord] = useState<MatchRecord | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  const startTimeRef = useRef<number>(Date.now());
  const botGuessesRef = useRef<string[]>([]);
  const botEvalsRef = useRef<TileStatus[][]>([]);

  const startMatchWithBot = useCallback(
    (bot: BotPersonality, nextLength: WordLength = wordLength) => {
      const picked = pickWordForBot(bot, nextLength);
      const salt = createSessionSalt();
      const token = encodeSecretWord(picked.word, salt);

      setSelectedBot(bot);
      setTargetMeta({
        token,
        entry: { tier: picked.tier, rating: picked.rating, hint: picked.hint },
        wordLength: nextLength,
      });
    setPlayerGuesses([]);
    setPlayerEvals([]);
    setCurrentGuess('');
    setStatusMessage(null);
    setShakingRow(null);
    setPlayerDone(false);
    setPlayerWon(false);
    setPlayerResigned(false);
    setPlayerTimeMs(0);
    setBotGuesses([]);
    setBotEvals([]);
    botGuessesRef.current = [];
    botEvalsRef.current = [];
    setBotDone(false);
    setBotWon(false);
    setBotTimeMs(0);
    setCompletedRecord(null);
    setBotChat(bot.chatLines.start);
    startTimeRef.current = Date.now();
    setElapsedMs(0);
    setRaceActive(true);
  }, [wordLength]);

  // Live elapsed timer
  useEffect(() => {
    if (!raceActive || (playerDone && botDone)) return;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startTimeRef.current);
    }, 200);
    return () => window.clearInterval(id);
  }, [botDone, playerDone, raceActive]);

  // Bot autonomous move timer (fast-forwards once player is finished so race resolves crisply)
  useEffect(() => {
    if (!raceActive || botDone || !targetMeta) return;

    const delay = playerDone ? 220 : getBotStepDelayMs(selectedBot);
    const timer = window.setTimeout(() => {
      const secret = decodeSecretWord(targetMeta.token);
      const nextGuess = chooseBotNextGuess({
        bot: selectedBot,
        priorGuesses: botGuessesRef.current,
        priorEvaluations: botEvalsRef.current,
        secretWordForPoolInclusion: secret,
      });
      const rowEval = evaluateGuess(nextGuess, secret);
      const nextGuesses = [...botGuessesRef.current, nextGuess];
      const nextEvals = [...botEvalsRef.current, rowEval];

      botGuessesRef.current = nextGuesses;
      botEvalsRef.current = nextEvals;
      setBotGuesses(nextGuesses);
      setBotEvals(nextEvals);

      const solved = nextGuess === secret;
      const exhausted =
        !solved && nextGuesses.length >= getMaxGuessesForLength(targetMeta.wordLength);
      if (solved || exhausted) {
        setBotDone(true);
        setBotWon(solved);
        setBotTimeMs(Date.now() - startTimeRef.current);
      } else {
        // Update reactive chat bubble
        const hits = rowEval.filter((s) => s === 'correct' || s === 'present').length;
        if (playerGuesses.length > nextGuesses.length && !playerWon) {
          setBotChat(selectedBot.chatLines.behind);
        } else if (hits >= 3) {
          setBotChat(selectedBot.chatLines.ahead);
        } else {
          setBotChat(selectedBot.chatLines.progress);
        }
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    botDone,
    botGuesses.length,
    playerDone,
    playerGuesses.length,
    playerWon,
    raceActive,
    selectedBot,
    targetMeta,
  ]);

  // Determine race winner once both player and bot complete
  const raceOutcome = useMemo<'player' | 'bot' | 'draw' | null>(() => {
    if (!playerDone || !botDone) return null;
    if (playerWon && !botWon) return 'player';
    if (!playerWon && botWon) return 'bot';
    if (!playerWon && !botWon) return 'draw';
    if (playerGuesses.length < botGuesses.length) return 'player';
    if (botGuesses.length < playerGuesses.length) return 'bot';
    return playerTimeMs <= botTimeMs ? 'player' : 'bot';
  }, [
    botDone,
    botGuesses.length,
    botTimeMs,
    botWon,
    playerDone,
    playerGuesses.length,
    playerTimeMs,
    playerWon,
  ]);

  // Persist MatchRecord exactly once when race completes
  useEffect(() => {
    if (!raceOutcome || completedRecord || !targetMeta) return;
    const secret = decodeSecretWord(targetMeta.token);

    if (raceOutcome === 'player') {
      setBotChat(selectedBot.chatLines.lose);
    } else if (raceOutcome === 'bot') {
      setBotChat(selectedBot.chatLines.win);
    }

    const record = onCompleteBotMatch({
      mode: 'bot',
      secretWord: secret,
      wordLength: targetMeta.wordLength,
      maxGuesses: getMaxGuessesForLength(targetMeta.wordLength),
      wordTier: targetMeta.entry.tier,
      wordRating: targetMeta.entry.rating,
      guesses: playerGuesses,
      evaluations: playerEvals,
      won: playerWon,
      resigned: playerResigned,
      hardMode: false,
      eloBefore: profile.elo,
      eloAfter: profile.elo,
      eloDelta: 0,
      isPlacement: false,
      durationMs: playerTimeMs,
      botName: selectedBot.name,
      botElo: selectedBot.elo,
      botWon,
      botGuessesCount: botGuesses.length,
    });
    setCompletedRecord(record);
  }, [
    botGuesses.length,
    botWon,
    completedRecord,
    onCompleteBotMatch,
    playerEvals,
    playerGuesses,
    playerResigned,
    playerTimeMs,
    playerWon,
    profile.elo,
    raceOutcome,
    selectedBot,
    targetMeta,
  ]);

  const triggerError = useCallback(
    (msg: string) => {
      playErrorSound(profile.soundEnabled);
      setStatusMessage(msg);
      setShakingRow(playerGuesses.length);
      window.setTimeout(() => setShakingRow(null), 350);
    },
    [playerGuesses.length, profile.soundEnabled]
  );

  const activeWordLength: WordLength = targetMeta?.wordLength || wordLength;
  const maxTries = getMaxGuessesForLength(activeWordLength);

  const submitGuess = useCallback(() => {
    if (!raceActive || playerDone || !targetMeta) return;
    if (currentGuess.length < activeWordLength) {
      triggerError('Not enough letters');
      return;
    }
    if (!isValidGuessWord(currentGuess, activeWordLength)) {
      triggerError('Not in word list');
      return;
    }

    const secret = decodeSecretWord(targetMeta.token);
    const rowEval = evaluateGuess(currentGuess, secret);
    const nextGuesses = [...playerGuesses, currentGuess];
    const nextEvals = [...playerEvals, rowEval];
    const solved = currentGuess === secret;
    const lost = !solved && nextGuesses.length >= maxTries;

    setPlayerGuesses(nextGuesses);
    setPlayerEvals(nextEvals);
    setCurrentGuess('');
    setStatusMessage(null);

    if (solved) {
      playWinSound(profile.soundEnabled);
    } else {
      playFlipSound(profile.soundEnabled);
    }

    if (solved || lost) {
      setPlayerDone(true);
      setPlayerWon(solved);
      setPlayerTimeMs(Date.now() - startTimeRef.current);
    }
  }, [
    activeWordLength,
    currentGuess,
    maxTries,
    playerDone,
    playerEvals,
    playerGuesses,
    profile.soundEnabled,
    raceActive,
    targetMeta,
    triggerError,
  ]);

  const handleKeyInput = useCallback(
    (key: string) => {
      if (!raceActive || playerDone) return;
      if (key === 'ENTER') {
        submitGuess();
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
      if (/^[A-Z]$/.test(key) && currentGuess.length < activeWordLength) {
        setCurrentGuess((prev) => prev + key);
        setStatusMessage(null);
        playKeySound(profile.soundEnabled);
      }
    },
    [
      activeWordLength,
      currentGuess.length,
      playerDone,
      profile.soundEnabled,
      raceActive,
      submitGuess,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!raceActive || playerDone) return;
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
  }, [handleKeyInput, playerDone, raceActive]);

  const handleResignRace = () => {
    if (!raceActive || playerDone) return;
    playResignSound(profile.soundEnabled);
    setPlayerDone(true);
    setPlayerWon(false);
    setPlayerResigned(true);
    setPlayerTimeMs(Date.now() - startTimeRef.current);
  };

  const keyboardStates = useMemo(
    () => getKeyboardStates(playerGuesses, playerEvals),
    [playerEvals, playerGuesses]
  );

  const tileSizeClass =
    activeWordLength === 7
      ? 'w-[40px] h-[44px] sm:w-[46px] sm:h-[48px] text-lg sm:text-xl'
      : activeWordLength === 6
      ? 'w-[44px] h-[48px] sm:w-[50px] sm:h-[52px] text-xl'
      : 'w-[50px] h-[50px] sm:w-[56px] sm:h-[56px] text-2xl';

  return (
    <div
      className={
        embedded
          ? 'space-y-5'
          : 'max-w-6xl mx-auto px-4 sm:px-6 py-5 pb-20 md:pb-8 space-y-6'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
        <div>
          <h2 className="font-display font-bold text-lg text-[var(--text-primary)] tracking-tight">
            Play vs. Word Bots ({activeWordLength}-Letter Race)
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Race AI personalities on the exact same secret word—fewer guesses or faster time wins
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!raceActive && (
            <div
              role="group"
              aria-label="Bot Word Length"
              className="flex items-center p-1 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg"
            >
              {([5, 6, 7] as const).map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => setWordLength(len)}
                  style={
                    wordLength === len
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }
                      : undefined
                  }
                  className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                    wordLength === len
                      ? ''
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {len}L
                </button>
              ))}
            </div>
          )}

          {raceActive && (
            <>
              <span className="font-mono tabular-nums text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                {formatSeconds(elapsedMs)}
              </span>
              {!playerDone && (
                <button
                  type="button"
                  onClick={handleResignRace}
                  className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-rose-400 text-xs font-medium inline-flex items-center gap-1.5 hover:border-rose-500/50"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Give Up</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setRaceActive(false)}
                className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Change Bot
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bot Selection Lobby */}
      {!raceActive && (
        <div
          data-testid="bot-roster"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {WORD_BOTS.map((bot) => (
              <div
                key={bot.id}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)] transition-colors rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3.5">
                    <Avatar src={bot.avatar} alt={bot.name} sizeClass="w-14 h-14" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="font-display font-bold text-lg text-[var(--text-primary)] truncate">
                          {bot.name}
                        </h2>
                        <span className="font-mono tabular-nums text-xs font-bold px-2 py-0.5 rounded bg-[var(--bg-elevated)] text-[var(--text-primary)]">
                          {bot.elo}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {bot.title}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {bot.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => startMatchWithBot(bot, wordLength)}
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-text)',
                  }}
                  className="w-full py-2.5 px-4 rounded-lg font-semibold text-xs inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>Challenge {bot.name}</span>
                </button>
              </div>
          ))}
        </div>
      )}

      {/* Active Head-to-Head Arena */}
      {raceActive && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
          {/* Player Board + Keyboard */}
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
              style={{ gridTemplateRows: `repeat(${maxTries}, minmax(0, 1fr))` }}
              className="grid gap-1.5 select-none"
              aria-label="Player Wordle Board"
            >
              {Array.from({ length: maxTries }).map((_, rowIdx) => {
                const isSubmitted = rowIdx < playerGuesses.length;
                const isCurrent = rowIdx === playerGuesses.length && !playerDone;
                const rowWord = isSubmitted
                  ? playerGuesses[rowIdx]
                  : isCurrent
                  ? currentGuess
                  : '';
                const rowEval = isSubmitted ? playerEvals[rowIdx] : null;
                return (
                  <div
                    key={rowIdx}
                    style={{
                      gridTemplateColumns: `repeat(${activeWordLength}, minmax(0, 1fr))`,
                    }}
                    className={`grid gap-1.5 ${
                      shakingRow === rowIdx ? 'animate-row-shake' : ''
                    }`}
                  >
                    {Array.from({ length: activeWordLength }).map((__, colIdx) => {
                      const ch = rowWord[colIdx] || '';
                      const st: TileStatus = rowEval
                        ? rowEval[colIdx]
                        : ch
                        ? 'tbd'
                        : 'empty';
                      let bg = 'var(--bg-sidebar)';
                      let border = 'var(--border-subtle)';
                      let fg = 'var(--text-primary)';
                      let anim = '';
                      if (st === 'tbd') {
                        bg = 'var(--bg-elevated)';
                        border = 'var(--text-secondary)';
                        anim = 'animate-tile-pop';
                      } else if (st === 'correct') {
                        bg = theme.correctHex;
                        border = theme.correctHex;
                        fg = getContrastTextHex(bg);
                        anim = 'animate-tile-flip';
                      } else if (st === 'present') {
                        bg = theme.presentHex;
                        border = theme.presentHex;
                        fg = getContrastTextHex(bg);
                        anim = 'animate-tile-flip';
                      } else if (st === 'absent') {
                        bg = theme.absentHex;
                        border = theme.absentHex;
                        fg = getContrastTextHex(bg);
                        anim = 'animate-tile-flip';
                      }
                      return (
                        <div
                          key={colIdx}
                          style={{
                            backgroundColor: bg,
                            borderColor: border,
                            color: fg,
                            ...(isSubmitted ? { animationDelay: `${colIdx * 65}ms` } : {}),
                          }}
                          className={`${tileSizeClass} rounded-md border-2 flex items-center justify-center font-mono font-bold uppercase ${anim}`}
                        >
                          {ch}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* On-Screen Keyboard */}
            <div
              className="w-full max-w-[490px] mt-5 space-y-1.5 select-none"
              role="group"
              aria-label="Bot Match Keyboard"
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

          {/* Right Panel: Bot Live Hidden-Letter Progress + Chat + Result */}
          <aside className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-subtle)]">
              <Avatar src={selectedBot.avatar} alt={selectedBot.name} sizeClass="w-12 h-12" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-base text-[var(--text-primary)] truncate">
                    {selectedBot.name}
                  </span>
                  <span className="font-mono tabular-nums text-xs font-bold text-[var(--accent)]">
                    {selectedBot.elo} Elo
                  </span>
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {botDone
                    ? botWon
                      ? `Finished in ${botGuesses.length}/${maxTries} (${formatSeconds(botTimeMs)})`
                      : `Failed (X/${maxTries})`
                    : `Thinking · Row ${botGuesses.length + 1}/${maxTries}`}
                </div>
              </div>
            </div>

            {/* Personality Chat Bubble */}
            <div
              data-testid="bot-chat-bubble"
              className="p-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)] flex items-start gap-2.5 text-xs text-[var(--text-secondary)] leading-relaxed"
            >
              <MessageSquare
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--accent)' }}
              />
              <span>&ldquo;{botChat}&rdquo;</span>
            </div>

            {/* Bot Mini Progress Board (BLANK LETTERS, colored tiles only) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Bot className="w-3.5 h-3.5" />
                  <span>Opponent Live Grid (Letters Hidden)</span>
                </span>
                <span className="font-mono tabular-nums">
                  {botGuesses.length}/{maxTries}
                </span>
              </div>

              <div
                data-testid="bot-progress-grid"
                aria-label="Bot Live Progress Grid with hidden letters"
                style={{ gridTemplateRows: `repeat(${maxTries}, minmax(0, 1fr))` }}
                className="grid gap-1.5 justify-center py-2 px-3 rounded-lg bg-[var(--bg-sidebar)] border border-[var(--border-subtle)]"
              >
                {Array.from({ length: maxTries }).map((_, rIdx) => {
                  const ev = botEvals[rIdx];
                  return (
                    <div
                      key={rIdx}
                      style={{
                        gridTemplateColumns: `repeat(${activeWordLength}, minmax(0, 1fr))`,
                      }}
                      className="grid gap-1.5"
                    >
                      {Array.from({ length: activeWordLength }).map((__, cIdx) => {
                        const st = ev ? ev[cIdx] : 'empty';
                        let bg = 'var(--bg-canvas)';
                        let border = 'var(--border-subtle)';
                        if (st === 'correct') {
                          bg = theme.correctHex;
                          border = theme.correctHex;
                        } else if (st === 'present') {
                          bg = theme.presentHex;
                          border = theme.presentHex;
                        } else if (st === 'absent') {
                          bg = theme.absentHex;
                          border = theme.absentHex;
                        }
                        return (
                          <div
                            key={cIdx}
                            style={{ backgroundColor: bg, borderColor: border }}
                            aria-label={`Bot row ${rIdx + 1} tile ${cIdx + 1}: ${st}`}
                            className={`${
                              activeWordLength === 7 ? 'w-6 h-6' : 'w-7 h-7'
                            } rounded border`}
                          />
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Waiting indicator if player finished before bot */}
            {playerDone && !botDone && (
              <div className="p-3 rounded-lg bg-[var(--bg-elevated)] text-xs text-center text-[var(--text-secondary)]">
                You finished in {playerWon ? `${playerGuesses.length}/${maxTries}` : `X/${maxTries}`} (
                {formatSeconds(playerTimeMs)}) — waiting for {selectedBot.name}...
              </div>
            )}

            {/* Post-Race Outcome Card */}
            {completedRecord && raceOutcome && (
              <div
                data-testid="bot-race-result"
                className="pt-3 border-t border-[var(--border-subtle)] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {raceOutcome === 'player' ? (
                      <Trophy className="w-4 h-4 text-emerald-400" />
                    ) : raceOutcome === 'bot' ? (
                      <XCircle className="w-4 h-4 text-rose-400" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-amber-400" />
                    )}
                    <span
                      className={`font-display font-bold text-base ${
                        raceOutcome === 'player'
                          ? 'text-emerald-400'
                          : raceOutcome === 'bot'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {raceOutcome === 'player'
                        ? `You Defeated ${selectedBot.name}!`
                        : raceOutcome === 'bot'
                        ? `${selectedBot.name} Wins`
                        : 'Draw Match'}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                    {completedRecord.secretWord}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-[var(--bg-sidebar)]">
                    <div className="text-[var(--text-secondary)]">You</div>
                    <div className="font-mono tabular-nums font-bold text-[var(--text-primary)] mt-0.5">
                      {playerWon ? `${playerGuesses.length}/${maxTries}` : `X/${maxTries}`} ·{' '}
                      {formatSeconds(playerTimeMs)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[var(--bg-sidebar)]">
                    <div className="text-[var(--text-secondary)]">{selectedBot.name}</div>
                    <div className="font-mono tabular-nums font-bold text-[var(--text-primary)] mt-0.5">
                      {botWon ? `${botGuesses.length}/${maxTries}` : `X/${maxTries}`} ·{' '}
                      {formatSeconds(botTimeMs)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => startMatchWithBot(selectedBot, activeWordLength)}
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }}
                    className="py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Rematch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAnalysis(completedRecord)}
                    className="py-2 px-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 hover:opacity-90"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span>Full Analysis</span>
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
