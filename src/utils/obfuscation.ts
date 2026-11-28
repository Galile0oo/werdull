/**
 * Lightweight runtime target-word obfuscation so plain-text secret words
 * are never held in readable memory/DOM state or unencoded storage while active.
 */
export interface ObfuscatedTarget {
  cipherHex: string;
  salt: string;
}

export function createSessionSalt(): string {
  const randomBytes = Array.from({ length: 8 }, () =>
    Math.floor(Math.random() * 256)
      .toString(16)
      .padStart(2, '0')
  ).join('');
  return `lx_${Date.now().toString(36)}_${randomBytes}`;
}

export function encodeSecretWord(word: string, salt: string): ObfuscatedTarget {
  const normalized = word.trim().toUpperCase();
  const hexChars: string[] = [];
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    const key = salt.charCodeAt(i % salt.length);
    const xored = (code ^ key ^ ((i * 37 + 19) & 0xff)) & 0xff;
    hexChars.push(xored.toString(16).padStart(2, '0'));
  }
  return {
    cipherHex: hexChars.join(''),
    salt,
  };
}

export function decodeSecretWord(target: ObfuscatedTarget): string {
  const { cipherHex, salt } = target;
  if (!cipherHex || !salt) return '';
  let out = '';
  for (let i = 0; i < cipherHex.length; i += 2) {
    const idx = i / 2;
    const byte = parseInt(cipherHex.slice(i, i + 2), 16);
    const key = salt.charCodeAt(idx % salt.length);
    const code = byte ^ key ^ ((idx * 37 + 19) & 0xff);
    out += String.fromCharCode(code);
  }
  return out;
}
