import type { CSSProperties } from 'react';
import type { UsernameFontId } from '../types/game';

export interface UsernameFontOption {
  id: UsernameFontId;
  name: string;
  category: string;
  cssFamily?: string;
}

export const USERNAME_FONT_OPTIONS: UsernameFontOption[] = [
  {
    id: 'default',
    name: 'Default',
    category: 'Sans',
  },
  {
    id: 'playfair',
    name: 'Playfair Display',
    category: 'Serif',
    cssFamily: "'Playfair Display', Georgia, serif",
  },
  {
    id: 'jetbrains',
    name: 'JetBrains Mono',
    category: 'Monospace',
    cssFamily: "'JetBrains Mono', monospace",
  },
  {
    id: 'cinzel',
    name: 'Cinzel',
    category: 'Royal',
    cssFamily: "'Cinzel', Georgia, serif",
  },
  {
    id: 'orbitron',
    name: 'Orbitron',
    category: 'Sci-Fi',
    cssFamily: "'Orbitron', sans-serif",
  },
  {
    id: 'space',
    name: 'Space Grotesk',
    category: 'Geometric',
    cssFamily: "'Space Grotesk', sans-serif",
  },
  {
    id: 'fredoka',
    name: 'Fredoka',
    category: 'Rounded',
    cssFamily: "'Fredoka', sans-serif",
  },
  {
    id: 'bebas',
    name: 'Bebas Neue',
    category: 'Display',
    cssFamily: "'Bebas Neue', sans-serif",
  },
];

const VALID_FONT_IDS = new Set<UsernameFontId>(
  USERNAME_FONT_OPTIONS.map((f) => f.id)
);

export function normalizeUsernameFontId(raw?: string | null): UsernameFontId {
  if (!raw) return 'default';
  const clean = raw.trim().toLowerCase() as UsernameFontId;
  return VALID_FONT_IDS.has(clean) ? clean : 'default';
}

export function getUsernameFontOption(
  fontId?: string | null
): UsernameFontOption {
  const id = normalizeUsernameFontId(fontId);
  return (
    USERNAME_FONT_OPTIONS.find((f) => f.id === id) || USERNAME_FONT_OPTIONS[0]
  );
}

export function getUsernameFontFamily(
  fontId?: string | null
): string | undefined {
  return getUsernameFontOption(fontId).cssFamily;
}

export function getUsernameStyle(
  color?: string | null,
  fontId?: string | null
): CSSProperties | undefined {
  const fontFamily = getUsernameFontFamily(fontId);
  const cleanColor = color && color.trim() ? color.trim() : undefined;
  if (!cleanColor && !fontFamily) return undefined;
  const style: CSSProperties = {};
  if (cleanColor) style.color = cleanColor;
  if (fontFamily) {
    style.fontFamily = fontFamily;
    if (normalizeUsernameFontId(fontId) === 'bebas') {
      style.letterSpacing = '0.03em';
    }
  }
  return style;
}
