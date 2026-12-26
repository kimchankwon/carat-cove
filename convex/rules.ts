export const CROWD = 4;
export const HELPS = 10;
export const HELP_GEMS = 5;
export const MOST_HELPS = 300;
export const MOST_HELPS_EACH = 150;
export const NICKNAME = 12;
export const STALE = 100_000;
export const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const SESSION = { accessTokenTtlSeconds: 3600, sessionMaxLifetimeSeconds: 180 * 86_400 };

const HOUR = 3_600_000;
const MOST = { save: 900_000, view: 700_000, edit: 200_000, name: 40, trail: 90, crowd: 13 * 6 };

export function sized(kind: keyof typeof MOST, value: { length: number }) {
  if (value.length > MOST[kind]) throw new Error(`Too much to send at once: ${kind}`);
}

export const onThisMachine = (address: string | undefined) => /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(address ?? '');

export function tidyNickname(text: string) {
  return [...text.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NICKNAME).join('').trim();
}

export function tidyCode(text: string) {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

export function newCode(random: () => number) {
  return Array.from({ length: CODE_LENGTH }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');
}

export function dayNumber(now: number, zone: number) {
  const minutes = Number.isFinite(zone) ? Math.max(-840, Math.min(840, zone)) : 0;
  return Math.floor((now + minutes * 60_000 - 5 * HOUR) / (24 * HOUR));
}
