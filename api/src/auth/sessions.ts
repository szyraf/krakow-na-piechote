import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type { StoredUser } from '../database/tables';
import { toPublicUser } from './accounts';
import type { AuthResult } from './auth.contract';

const SESSION_DAYS = 30;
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

/** Issues tokens. Internal to the auth module: used by registration, login and guest accounts. */
@Injectable()
export class Sessions {
  constructor(private readonly db: DatabaseService) {}

  /** A new token for the user. Expired sessions are dropped on the way. */
  start(user: StoredUser): AuthResult {
    const token = randomBytes(32).toString('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * HOUR_MS).toISOString();
    this.db.data.sessions = this.db.data.sessions.filter((s) => s.expiresAt > now.toISOString());
    this.db.data.sessions.push({ tokenHash: tokenHash(token), userId: user.id, expiresAt });
    this.db.save();
    return { token, user: toPublicUser(user) };
  }
}
