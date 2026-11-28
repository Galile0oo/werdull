import { TileStatus } from '../types/game';

export const MAX_CASUAL_HINTS = 4;

export interface ProgressiveHintResult {
  tier: 1 | 2 | 3 | 4;
  text: string;
  revealedPosition?: number;
}

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function generateProgressiveHint(params: {
  secretWord: string;
  categoryHint: string;
  guesses: string[];
  evaluations: TileStatus[][];
  currentHintsUsed: number;
  revealedPositions: number[];
}): ProgressiveHintResult | null {
  const {
    secretWord,
    categoryHint,
    guesses,
    evaluations,
    currentHintsUsed,
    revealedPositions,
  } = params;

  if (currentHintsUsed >= MAX_CASUAL_HINTS) return null;

  const secret = secretWord.toUpperCase();
  const nextTier = (currentHintsUsed + 1) as 1 | 2 | 3 | 4;

  if (nextTier === 1) {
    const cleanClue = categoryHint?.trim()
      ? categoryHint.trim()
      : `A ${secret.length}-letter English vocabulary word.`;
    return {
      tier: 1,
      text: `Hint 1 (Clue): ${cleanClue}`,
    };
  }

  if (nextTier === 2) {
    const letters = secret.split('');
    const vowelCount = letters.filter((ch) => VOWELS.has(ch)).length;
    const hasDuplicates = new Set(letters).size < letters.length;

    const alreadyAbsent = new Set<string>();
    const secretSet = new Set(letters);
    guesses.forEach((g, rIdx) => {
      const ev = evaluations[rIdx];
      if (!ev) return;
      g.toUpperCase()
        .split('')
        .forEach((ch, cIdx) => {
          if (ev[cIdx] === 'absent' && !secretSet.has(ch)) {
            alreadyAbsent.add(ch);
          }
        });
    });

    const eliminatedSample = ALPHABET.filter(
      (ch) => !secretSet.has(ch) && !alreadyAbsent.has(ch)
    ).slice(0, 4);

    const elimText =
      eliminatedSample.length > 0
        ? `Ruled out: ${eliminatedSample.join(', ')} are NOT in the word.`
        : '';

    return {
      tier: 2,
      text: `Hint 2 (Structure): ${vowelCount} vowel${
        vowelCount === 1 ? '' : 's'
      } · ${
        hasDuplicates ? 'Contains duplicate letters' : 'All letters are unique'
      }${elimText ? ` · ${elimText}` : ''}`,
    };
  }

  // Tiers 3 & 4 reveal exact unrevealed letter positions
  const greenPositions = new Set<number>(revealedPositions);
  guesses.forEach((_, rIdx) => {
    const ev = evaluations[rIdx];
    if (!ev) return;
    ev.forEach((st, cIdx) => {
      if (st === 'correct') greenPositions.add(cIdx);
    });
  });

  const candidatePositions: number[] = [];
  for (let i = 0; i < secret.length; i++) {
    if (!greenPositions.has(i)) candidatePositions.push(i);
  }

  const pickIdx =
    candidatePositions.length > 0
      ? candidatePositions[Math.floor(candidatePositions.length / 2)]
      : 0;

  return {
    tier: nextTier,
    revealedPosition: pickIdx,
    text: `Hint ${nextTier} (Letter Reveal): Letter #${pickIdx + 1} is '${secret[pickIdx]}'.`,
  };
}
