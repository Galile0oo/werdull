import { ModerationState, OffenseRecord } from '../types/game';

const PROFANITY_TERMS = [
  'fuck',
  'fucking',
  'fucker',
  'shit',
  'shitty',
  'bullshit',
  'bitch',
  'asshole',
  'bastard',
  'dickhead',
  'cunt',
  'motherfucker',
  'wtf',
];

const HARASSMENT_TERMS = [
  'kys',
  'kill yourself',
  'idiot',
  'moron',
  'loser',
  'trash player',
  'you suck',
  'uninstall',
  'worthless',
  'pathetic',
];

const HATE_SLUR_TERMS = [
  'faggot',
  'fag',
  'nigger',
  'nigga',
  'retard',
  'retarded',
  'spic',
  'kike',
  'chink',
  'tranny',
  'nazi',
];

export interface ModerationScanResult {
  flagged: boolean;
  category: 'Profanity' | 'Harassment' | 'Hate Speech' | null;
  matchedTerm: string | null;
  severity: 'standard' | 'severe' | null;
}

function normalizeForScan(input: string): string {
  return input
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[1!|]/g, 'i')
    .replace(/[3]/g, 'e')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[*_~`]/g, '');
}

function containsTerm(normalized: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`\\b${escaped}\\b`, 'i');
  return regex.test(normalized);
}

export function scanContentForViolations(text: string): ModerationScanResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { flagged: false, category: null, matchedTerm: null, severity: null };
  }

  const normalized = normalizeForScan(trimmed);

  for (const term of HATE_SLUR_TERMS) {
    if (containsTerm(normalized, term)) {
      return {
        flagged: true,
        category: 'Hate Speech',
        matchedTerm: term,
        severity: 'severe',
      };
    }
  }

  for (const term of HARASSMENT_TERMS) {
    if (containsTerm(normalized, term)) {
      return {
        flagged: true,
        category: 'Harassment',
        matchedTerm: term,
        severity: 'standard',
      };
    }
  }

  for (const term of PROFANITY_TERMS) {
    if (containsTerm(normalized, term)) {
      return {
        flagged: true,
        category: 'Profanity',
        matchedTerm: term,
        severity: 'standard',
      };
    }
  }

  return { flagged: false, category: null, matchedTerm: null, severity: null };
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function getBanDurationForOffense(offenseNumber: number): {
  durationMs: number | null;
  label: string | null;
} {
  if (offenseNumber <= 2) {
    return { durationMs: null, label: null };
  }
  if (offenseNumber === 3) {
    return { durationMs: 24 * HOUR_MS, label: '24-Hour Community Ban' };
  }
  if (offenseNumber === 4) {
    return { durationMs: 7 * DAY_MS, label: '7-Day Community Ban' };
  }
  if (offenseNumber === 5) {
    return { durationMs: 30 * DAY_MS, label: '30-Day Community Ban' };
  }
  return { durationMs: 365 * DAY_MS, label: '1-Year Community Ban' };
}

export function applyModerationPenalty(
  currentState: ModerationState,
  scan: ModerationScanResult,
  rawText: string,
  nowMs: number = Date.now()
): {
  nextState: ModerationState;
  latestOffense: OffenseRecord;
} {
  const offenseNumber = currentState.offenseCount + 1;
  const { durationMs, label } = getBanDurationForOffense(offenseNumber);
  const banUntilMs = durationMs ? nowMs + durationMs : currentState.banUntilMs;
  const warningsCount =
    offenseNumber <= 2 ? currentState.warningsCount + 1 : currentState.warningsCount;

  const actionTaken =
    offenseNumber <= 2
      ? `Post blocked · Official Account Warning #${offenseNumber}`
      : `Post blocked · ${label}`;

  const excerpt =
    rawText.trim().length > 48
      ? `${rawText.trim().slice(0, 48)}...`
      : rawText.trim();

  const latestOffense: OffenseRecord = {
    id: `off_${nowMs}_${offenseNumber}`,
    offenseNumber,
    category: scan.category || 'Policy Violation',
    excerpt,
    actionTaken,
    issuedAt: nowMs,
    banUntilMs,
  };

  const nextState: ModerationState = {
    offenseCount: offenseNumber,
    warningsCount,
    banUntilMs,
    banLabel: label || currentState.banLabel,
    offenseLog: [latestOffense, ...currentState.offenseLog],
  };

  return { nextState, latestOffense };
}

export function isUserBanned(state: ModerationState, nowMs: number = Date.now()): boolean {
  return Boolean(state.banUntilMs && state.banUntilMs > nowMs);
}

export function formatRemainingBan(banUntilMs: number, nowMs: number = Date.now()): string {
  const diff = Math.max(0, banUntilMs - nowMs);
  if (diff <= 0) return '0s';

  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m ${seconds}s`;
  }
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}
