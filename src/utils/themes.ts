import { ThemePresetId, ThemeSettings, TilePresetId } from '../types/game';

export interface UiThemeConfig {
  id: ThemePresetId;
  name: string;
  tagline: string;
  description: string;
  isLight: boolean;
  bgCanvas: string;
  bgSidebar: string;
  bgSurface: string;
  bgElevated: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  defaultAccent: string;
  accentText: string;
  fontDisplay: string;
  fontSans: string;
  cardRadius: string;
  btnRadius: string;
}

export const UI_THEMES: Record<ThemePresetId, UiThemeConfig> = {
  'classic-wordle-ui': {
    id: 'classic-wordle-ui',
    name: 'Classic Wordle',
    tagline: 'Default Skin',
    description: 'Signature dark editorial tile layout with crisp borders and balanced contrast.',
    isLight: false,
    bgCanvas: '#121213',
    bgSidebar: '#18181A',
    bgSurface: '#1E1E21',
    bgElevated: '#27272B',
    borderSubtle: '#3A3A3C',
    textPrimary: '#F8F8F8',
    textSecondary: '#B3B3B8',
    textMuted: '#7E7E85',
    defaultAccent: '#538D4E',
    accentText: '#FFFFFF',
    fontDisplay: "'Bricolage Grotesque', system-ui, sans-serif",
    fontSans: "'Plus Jakarta Sans', system-ui, sans-serif",
    cardRadius: '0.75rem',
    btnRadius: '0.5rem',
  },
  'chess-pro': {
    id: 'chess-pro',
    name: 'Pro Arena',
    tagline: 'Tournament Dark',
    description: 'Obsidian walnut canvas with warm slate cards and iconic arena emerald.',
    isLight: false,
    bgCanvas: '#161512',
    bgSidebar: '#1B1A17',
    bgSurface: '#21201D',
    bgElevated: '#2A2925',
    borderSubtle: '#32302A',
    textPrimary: '#F3F2EE',
    textSecondary: '#A6A39B',
    textMuted: '#7A776E',
    defaultAccent: '#81B64C',
    accentText: '#161512',
    fontDisplay: "'Outfit', system-ui, sans-serif",
    fontSans: "'Plus Jakarta Sans', system-ui, sans-serif",
    cardRadius: '0.875rem',
    btnRadius: '0.625rem',
  },
  'minimalist-zen': {
    id: 'minimalist-zen',
    name: 'Minimalist Zen',
    tagline: 'Geometric Matte',
    description: 'Razor-sharp 4px architectural framing, deep fjord slate, and ice-cyan focus.',
    isLight: false,
    bgCanvas: '#0D1117',
    bgSidebar: '#11161E',
    bgSurface: '#161B22',
    bgElevated: '#1F2630',
    borderSubtle: '#2B3442',
    textPrimary: '#E6EDF3',
    textSecondary: '#9CA7B4',
    textMuted: '#6E7A8A',
    defaultAccent: '#38BDF8',
    accentText: '#0D1117',
    fontDisplay: "'JetBrains Mono', ui-monospace, monospace",
    fontSans: "'Outfit', system-ui, sans-serif",
    cardRadius: '0.25rem',
    btnRadius: '0.25rem',
  },
  'crisp-daylight': {
    id: 'crisp-daylight',
    name: 'Crisp Daylight',
    tagline: 'Editorial Light',
    description: 'Warm tournament paper canvas with high-contrast charcoal ink and tactile shadows.',
    isLight: true,
    bgCanvas: '#F5F4EF',
    bgSidebar: '#ECEAE2',
    bgSurface: '#FFFFFF',
    bgElevated: '#E7E4DA',
    borderSubtle: '#D4D0C4',
    textPrimary: '#1A1916',
    textSecondary: '#545149',
    textMuted: '#78746A',
    defaultAccent: '#4D8B41',
    accentText: '#FFFFFF',
    fontDisplay: "'Bricolage Grotesque', system-ui, sans-serif",
    fontSans: "'Plus Jakarta Sans', system-ui, sans-serif",
    cardRadius: '0.875rem',
    btnRadius: '0.625rem',
  },
};

export function normalizeUiThemeId(raw: unknown): ThemePresetId {
  if (
    raw === 'classic-wordle-ui' ||
    raw === 'chess-pro' ||
    raw === 'minimalist-zen' ||
    raw === 'crisp-daylight'
  ) {
    return raw;
  }
  switch (raw) {
    case 'classic-dark':
      return 'chess-pro';
    case 'pure-light':
      return 'crisp-daylight';
    case 'nordic-slate':
      return 'minimalist-zen';
    case 'midnight-oled':
    default:
      return 'classic-wordle-ui';
  }
}

export interface TilePresetConfig {
  id: Exclude<TilePresetId, 'custom'>;
  name: string;
  description: string;
  correctHex: string;
  presentHex: string;
  absentHex: string;
}

export const TILE_PRESETS: TilePresetConfig[] = [
  {
    id: 'classic-wordle',
    name: 'Classic Wordle',
    description: 'Signature green exact match and warm amber partial match.',
    correctHex: '#538D4E',
    presentHex: '#B59F3B',
    absentHex: '#3A3A3C',
  },
  {
    id: 'colorblind',
    name: 'Colorblind High-Contrast',
    description: 'Accessible orange and sky-blue palette with crisp separation.',
    correctHex: '#F5793A',
    presentHex: '#85C0F9',
    absentHex: '#3A3A3C',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    description: 'High-contrast cyan and magenta tiles for dark arenas.',
    correctHex: '#0891B2',
    presentHex: '#C026D3',
    absentHex: '#27272A',
  },
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  uiTheme: 'classic-wordle-ui',
  tilePreset: 'classic-wordle',
  correctHex: '#538D4E',
  presentHex: '#B59F3B',
  absentHex: '#3A3A3C',
  accentHex: '#538D4E',
};

export function getContrastTextHex(bgHex: string): string {
  const clean = bgHex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#161512' : '#FFFFFF';
}
