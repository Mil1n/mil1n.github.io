import { randomInt, inspectPassword } from './core.js';

const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// These are raw locally generated secrets, not issued credentials for any service.
export function generateTool(kind, size = 32, count = 8, cryptoRef = globalThis.crypto) {
  if (typeof cryptoRef?.getRandomValues !== 'function') throw new Error('crypto');
  if (kind === 'uuid') {
    const bytes = cryptoRef.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const h = hex(bytes);
    return [h.slice(0,8), h.slice(8,12), h.slice(12,16), h.slice(16,20), h.slice(20)].join('-');
  }
  if (kind === 'recovery') {
    if (!Number.isInteger(count) || count < 2 || count > 20) throw new RangeError('range');
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    return Array.from({ length: count }, () =>
      Array.from({ length: 4 }, () =>
        Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length, cryptoRef)]).join('')
      ).join('-')
    ).join('\n');
  }
  if (!['token', 'key'].includes(kind) || ![16, 32, 64].includes(size)) throw new RangeError('range');
  const bytes = cryptoRef.getRandomValues(new Uint8Array(size));
  return kind === 'key' ? hex(bytes) : base64url(bytes);
}

export async function checkExposure(value, { fetcher = globalThis.fetch, signal } = {}) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 256) throw new Error('range');
  // SHA-1 is used only for the public range lookup; it is not used to store passwords.
  const hash = hex(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(value))).toUpperCase();
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const response = await fetcher('https://api.pwnedpasswords.com/range/' + hash.slice(0,5), {
    method: 'GET', headers: { 'Add-Padding': 'true' }, credentials: 'omit',
    cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', signal
  });
  if (!response.ok) throw new Error('exposureUnavailable');
  const body = await response.text();
  if (body.length > 1_000_000) throw new Error('exposureUnavailable');
  let matches = 0, rows = 0;
  for (const line of body.trim().split(/\r?\n/)) {
    const row = /^([0-9A-F]{35}):(\d{1,15})$/i.exec(line);
    if (!row) throw new Error('exposureUnavailable');
    rows++;
    if (row[1].toUpperCase() === hash.slice(5)) matches = Math.max(matches, Number(row[2]));
  }
  if (!rows) throw new Error('exposureUnavailable');
  return matches;
}

// Only aggregate signals leave this function. Do not retain, hash, send, or display password values.
export function localSafetyLab(values) {
  if (!Array.isArray(values)||values.length>3||values.some(v=>typeof v!=='string'||v.length>256)) throw new RangeError('range');
  const filled=values.filter(Boolean);
  return {count:filled.length,duplicates:filled.length-new Set(filled).size,
    short:filled.filter(v=>[...v].length<16).length,
    common:filled.filter(v=>!inspectPassword(v).checks.noPatterns).length};
}
