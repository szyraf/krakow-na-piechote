import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Accounts, toPublicUser } from '../accounts';
import type { User } from '../auth.contract';
import { tokenHash } from '../sessions';

/** The user behind a bearer token, or null for a missing, unknown or expired one. */
@Injectable()
export class FindSessionUserHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly accounts: Accounts,
  ) {}

  execute(token: string): User | null {
    if (!token) return null;
    const hash = tokenHash(token);
    const session = this.db.data.sessions.find((s) => s.tokenHash === hash);
    if (!session || session.expiresAt < new Date().toISOString()) return null;
    const user = this.accounts.byId(session.userId);
    return user ? toPublicUser(user) : null;
  }
}
