import { getAnswerPoolByLength } from '../data/words';
import { WordEntry, WordLength } from '../types/game';

export interface DecodedChallengeCode {
  valid: boolean;
  code?: string;
  wordLength?: WordLength;
  index?: number;
  wordEntry?: WordEntry;
  error?: string;
}

export function encodeChallengeCode(wordLength: WordLength, index: number): string {
  const pool = getAnswerPoolByLength(wordLength);
  const safeIdx = Math.abs(Math.floor(index)) % pool.length;
  return `WRD-${wordLength}-${String(safeIdx).padStart(3, '0')}`;
}

export function decodeChallengeCode(raw: string): DecodedChallengeCode {
  const normalized = raw.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, error: 'Enter a friend challenge code (e.g., WRD-5-042).' };
  }
  const match = normalized.match(/^WRD-(5|6|7)-(\d{1,4})$/);
  if (!match) {
    return {
      valid: false,
      error: 'Invalid format. Use WRD-5-042, WRD-6-018, or WRD-7-009.',
    };
  }
  const wordLength = Number(match[1]) as WordLength;
  const index = Number(match[2]);
  const pool = getAnswerPoolByLength(wordLength);

  if (!Number.isInteger(index) || index < 0 || index >= pool.length) {
    return {
      valid: false,
      error: `Challenge index out of range for ${wordLength}-letter words (000–${String(
        pool.length - 1
      ).padStart(3, '0')}).`,
    };
  }

  return {
    valid: true,
    code: encodeChallengeCode(wordLength, index),
    wordLength,
    index,
    wordEntry: pool[index],
  };
}

export function generateChallengeCode(
  wordLength: WordLength,
  randomFn: () => number = Math.random
): { code: string; wordLength: WordLength; index: number; wordEntry: WordEntry } {
  const pool = getAnswerPoolByLength(wordLength);
  const index = Math.floor(randomFn() * pool.length) % pool.length;
  return {
    code: encodeChallengeCode(wordLength, index),
    wordLength,
    index,
    wordEntry: pool[index],
  };
}

export function formatDurationClock(durationMs?: number): string {
  const totalSec = Math.max(0, Math.round((durationMs || 0) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatChallengeComparisonText(params: {
  challengeCode: string;
  wordLength: WordLength;
  won: boolean;
  resigned?: boolean;
  guessesUsed: number;
  durationMs?: number;
  accuracyPct: number;
  friendLabel?: string;
  friendGuesses?: number | null;
  friendTime?: string;
  friendAccuracy?: number | null;
}): string {
  const maxTries = params.wordLength === 7 ? 7 : 6;
  const scoreStr = params.resigned
    ? 'Gave Up'
    : params.won
    ? `${params.guessesUsed}/${maxTries}`
    : `X/${maxTries}`;
  const timeStr = formatDurationClock(params.durationMs);
  const lines = [
    `Werdull Friend Challenge (${params.challengeCode} · ${params.wordLength}L)`,
    `My Score: ${scoreStr} · Time: ${timeStr} · CAPS Accuracy: ${params.accuracyPct}%`,
  ];

  if (
    params.friendGuesses !== undefined &&
    params.friendGuesses !== null
  ) {
    const fName = params.friendLabel?.trim() || 'Friend';
    const fScore =
      params.friendGuesses === 0
        ? `X/${maxTries}`
        : `${params.friendGuesses}/${maxTries}`;
    const fTime = params.friendTime?.trim() || '--:--';
    const fAcc =
      params.friendAccuracy !== undefined && params.friendAccuracy !== null
        ? `${params.friendAccuracy}%`
        : '--%';
    lines.push(`${fName}: ${fScore} · Time: ${fTime} · CAPS Accuracy: ${fAcc}`);
  }

  return lines.join('\n');
}

const CHALLENGE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateCustomChallengeCode(
  wordLength: WordLength,
  randomFn: () => number = Math.random
): string {
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    const idx = Math.floor(randomFn() * CHALLENGE_CODE_ALPHABET.length) %
      CHALLENGE_CODE_ALPHABET.length;
    suffix += CHALLENGE_CODE_ALPHABET[idx];
  }
  return `WRD-C${wordLength}-${suffix}`;
}

export function validateCustomWordList(
  rawWords: string[],
  wordLength: WordLength
): { valid: boolean; words: string[]; errors: string[] } {
  const cleaned = rawWords.map((w) => w.trim().toUpperCase());
  const nonEmpty = cleaned.filter((w) => w.length > 0);
  const errors: string[] = [];

  if (nonEmpty.length === 0) {
    return {
      valid: false,
      words: [],
      errors: [`Enter 1 to 5 secret ${wordLength}-letter words.`],
    };
  }
  if (nonEmpty.length > 5) {
    errors.push('Maximum 5 custom words allowed per challenge.');
  }

  nonEmpty.forEach((word, idx) => {
    if (!/^[A-Z]+$/.test(word)) {
      errors.push(`Word ${idx + 1} ("${word}") must contain letters A–Z only.`);
    } else if (word.length !== wordLength) {
      errors.push(
        `Word ${idx + 1} ("${word}") must be exactly ${wordLength} letters (currently ${word.length}).`
      );
    }
  });

  return {
    valid: errors.length === 0 && nonEmpty.length >= 1 && nonEmpty.length <= 5,
    words: nonEmpty,
    errors,
  };
}

