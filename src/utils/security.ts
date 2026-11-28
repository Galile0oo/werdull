const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function isValidEmailFormat(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function generateTotpSecret(length: number = 16): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    const idx = Math.floor(Math.random() * BASE32_ALPHABET.length);
    out += BASE32_ALPHABET[idx];
  }
  return out;
}

/**
 * Computes a deterministic 6-digit 30-second-window authenticator code from a Base32 secret.
 */
export function computeCurrentTotpCode(
  secret: string,
  nowMs: number = Date.now(),
  windowOffset: number = 0
): string {
  const clean = secret.replace(/[^A-Z2-7]/gi, '').toUpperCase() || 'WERDULL2FA';
  const counter = Math.floor(nowMs / 30000) + windowOffset;
  let hash = 2166136261;
  const input = `${clean}:${counter}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const codeNum = (hash >>> 0) % 1000000;
  return String(codeNum).padStart(6, '0');
}

export function verifyTotpCode(
  secret: string,
  candidateCode: string,
  nowMs: number = Date.now()
): boolean {
  const clean = candidateCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  for (const offset of [-1, 0, 1]) {
    if (computeCurrentTotpCode(secret, nowMs, offset) === clean) {
      return true;
    }
  }
  return false;
}

export function generateBackupCodes(count: number = 6): string[] {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    let left = '';
    let right = '';
    for (let j = 0; j < 4; j += 1) {
      left += chars[Math.floor(Math.random() * chars.length)];
      right += chars[Math.floor(Math.random() * chars.length)];
    }
    codes.push(`${left}-${right}`);
  }
  return codes;
}

export function consumeBackupCode(
  backupCodes: string[] | undefined,
  candidate: string
): { valid: boolean; remaining: string[] } {
  const list = backupCodes || [];
  const normalized = candidate.trim().toUpperCase();
  const idx = list.findIndex((c) => c.toUpperCase() === normalized);
  if (idx === -1) {
    return { valid: false, remaining: list };
  }
  const remaining = list.filter((_, i) => i !== idx);
  return { valid: true, remaining };
}
