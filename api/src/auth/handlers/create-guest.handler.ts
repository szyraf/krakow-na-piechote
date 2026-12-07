import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../database/database.service';
import type { StoredUser } from '../../database/tables';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import type { AuthResult } from '../auth.contract';
import { HOUR_MS, recent, Sessions } from '../sessions';

// High on purpose: a whole lecture hall shares one public IP address.
const MAX_GUESTS_PER_HOUR = 300;

export class CreateGuestCommand extends Request<AuthResult> {
  constructor(readonly ip: string) {
    super();
  }
}

@Injectable()
@Handles(CreateGuestCommand)
export class CreateGuestHandler implements RequestHandler<CreateGuestCommand> {
  // ponytail: the counter lives in memory: it resets on restart and is not shared between processes.
  private readonly creations = new Map<string, number[]>();

  constructor(
    private readonly db: DatabaseService,
    private readonly sessions: Sessions,
  ) {}

  execute({ ip }: CreateGuestCommand): AuthResult {
    const created = recent(this.creations, ip, HOUR_MS);
    if (created.length >= MAX_GUESTS_PER_HOUR)
      throw new HttpException('Za dużo nowych kont z tej sieci. Spróbuj za chwilę.', HttpStatus.TOO_MANY_REQUESTS);
    created.push(Date.now());
    const user: StoredUser = { id: randomUUID(), email: null, name: 'Gość', role: 'user', guest: true, salt: '', hash: '' };
    this.db.data.users.push(user);
    return this.sessions.start(user);
  }
}
