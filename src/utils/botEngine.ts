import { ALL_ANSWER_WORDS, VALID_GUESS_SET } from '../data/words';
import { BotPersonality, TileStatus, WordLength } from '../types/game';
import {
  filterValidCandidates,
  findBestGuessForState,
  getSortedDictionary,
} from './stockfishEngine';

const ALL_BOT_POOL = Array.from(
  new Set([
    ...ALL_ANSWER_WORDS.map((w) => w.word),
    ...Array.from(VALID_GUESS_SET),
  ])
);

export function chooseBotNextGuess(params: {
  bot: BotPersonality;
  priorGuesses: string[];
  priorEvaluations: TileStatus[][];
  secretWordForPoolInclusion: string;
  randomFn?: () => number;
}): string {
  const {
    bot,
    priorGuesses,
    priorEvaluations,
    secretWordForPoolInclusion,
    randomFn = Math.random,
  } = params;

  const secret = secretWordForPoolInclusion.toUpperCase();
  const rawLen = secret.length;
  const wordLen: WordLength = rawLen === 6 || rawLen === 7 ? rawLen : 5;
  const usedSet = new Set(priorGuesses.map((g) => g.toUpperCase()));

  if (priorGuesses.length === 0) {
    if (wordLen === 6) return 'SLATES';
    if (wordLen === 7) return 'LANTERN';
    const idx = Math.floor(randomFn() * bot.openers.length) % bot.openers.length;
    return bot.openers[idx];
  }

  const dictForLen = wordLen === 5 ? ALL_BOT_POOL : getSortedDictionary(wordLen);
  const basePool = dictForLen.includes(secret) ? dictForLen : [secret, ...dictForLen];

  const validCandidates = filterValidCandidates(
    priorGuesses,
    priorEvaluations,
    basePool
  ).filter((w) => !usedSet.has(w));

  if (validCandidates.length === 1) {
    if (bot.skillLevel === 1 && priorGuesses.length < 4 && randomFn() < 0.3) {
      const alt = dictForLen.filter((w) => !usedSet.has(w));
      return alt[Math.floor(randomFn() * alt.length) % alt.length] || validCandidates[0];
    }
    return validCandidates[0];
  }

  if (bot.skillLevel === 5) {
    if (validCandidates.length === 2) return validCandidates[0];
    return findBestGuessForState(validCandidates, priorGuesses.length, usedSet, wordLen).word;
  }

  if (bot.skillLevel === 4) {
    if (validCandidates.length <= 3 || randomFn() < 0.85) {
      return findBestGuessForState(validCandidates, priorGuesses.length, usedSet, wordLen).word;
    }
    return validCandidates[Math.floor(randomFn() * validCandidates.length)];
  }

  if (bot.skillLevel === 3) {
    if (validCandidates.length > 0) {
      if (randomFn() < 0.55) {
        return findBestGuessForState(validCandidates, priorGuesses.length, usedSet, wordLen).word;
      }
      return validCandidates[Math.floor(randomFn() * validCandidates.length)];
    }
  }

  if (bot.skillLevel === 2) {
    if (validCandidates.length > 0 && (randomFn() < 0.78 || priorGuesses.length >= 3)) {
      return validCandidates[Math.floor(randomFn() * validCandidates.length)];
    }
    const fallback = dictForLen.filter((w) => !usedSet.has(w));
    return fallback[Math.floor(randomFn() * fallback.length)] || dictForLen[0];
  }

  if (validCandidates.length > 0 && (priorGuesses.length >= 4 || randomFn() < 0.52)) {
    return validCandidates[Math.floor(randomFn() * validCandidates.length)];
  }
  const casualPool = dictForLen.slice(0, 60).filter((w) => !usedSet.has(w));
  return casualPool[Math.floor(randomFn() * casualPool.length)] || dictForLen[0];
}

export function getBotStepDelayMs(
  bot: BotPersonality,
  randomFn: () => number = Math.random
): number {
  return Math.round(
    bot.minDelayMs + randomFn() * (bot.maxDelayMs - bot.minDelayMs)
  );
}
