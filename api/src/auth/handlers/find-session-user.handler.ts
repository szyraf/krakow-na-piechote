import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { Accounts, toPublicUser } from '../accounts';
import type { User } from '../auth.contract';
import { tokenHash } from '../sessions';

/** The user behind a bearer token, or null for a missing, unknown or expired one. */
export class FindSessionUserQuery extends Request<User | null> {
  constructor(readonly token: string) {
    super();
  }
}

@Injectable()
@Handles(FindSessionUserQuery)
export class FindSessionUserHandler implements RequestHandler<FindSessionUserQuery> {
  constructor(
    private readonly db: DatabaseService,
    private readonly accounts: Accounts,
  ) {}

  execute({ token }: FindSessionUserQuery): User | null {
    if (!token) return null;
    const hash = tokenHash(token);
    const session = this.db.data.sessions.find((s) => s.tokenHash === hash);
    if (!session || session.expiresAt < new Date().toISOString()) return null;
    const user = this.accounts.byId(session.userId);
    return user ? toPublicUser(user) : null;
  }
}
