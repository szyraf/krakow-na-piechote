import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { DatabaseService } from '../../database/database.service';
import type { StoredUser } from '../../database/tables';
import { toPublicUser } from '../accounts';
import type { AuthResult } from '../auth.contract';
import { HOUR_MS, SESSION_DAYS, tokenHash } from '../sessions';

/** Issues a new token for the user. Expired sessions are dropped on the way. */
@Injectable()
export class StartSessionHandler {
  constructor(private readonly db: DatabaseService) {}

  execute(user: StoredUser): AuthResult {
    const token = randomBytes(32).toString('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * HOUR_MS).toISOString();
    this.db.data.sessions = this.db.data.sessions.filter((s) => s.expiresAt > now.toISOString());
    this.db.data.sessions.push({ tokenHash: tokenHash(token), userId: user.id, expiresAt });
    this.db.save();
    return { token, user: toPublicUser(user) };
  }
}
