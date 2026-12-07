import { createHash } from 'node:crypto';

export const SESSION_DAYS = 30;
export const HOUR_MS = 60 * 60 * 1000;

/** Only the hash of a token is stored: a leaked data file does not give access to live sessions. */
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');

/** Timestamps for `key` newer than the window. The returned array is the stored one: push to record a new event. */
export function recent(log: Map<string, number[]>, key: string, windowMs: number): number[] {
  const cutoff = Date.now() - windowMs;
  const kept = (log.get(key) ?? []).filter((t) => t > cutoff);
  log.set(key, kept);
  return kept;
}
