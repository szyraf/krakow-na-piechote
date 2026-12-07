import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DatabaseService } from '../../database/database.service';
import type { StoredUser } from '../../database/tables';
import type { AuthResult } from '../auth.contract';
import { HOUR_MS, recent } from '../sessions';
import { StartSessionHandler } from './start-session.handler';

// High on purpose: a whole lecture hall shares one public IP address.
const MAX_GUESTS_PER_HOUR = 300;

@Injectable()
export class CreateGuestHandler {
  // ponytail: the counter lives in memory: it resets on restart and is not shared between processes.
  private readonly creations = new Map<string, number[]>();

  constructor(
    private readonly db: DatabaseService,
    private readonly startSession: StartSessionHandler,
  ) {}

  execute(ip: string): AuthResult {
    const created = recent(this.creations, ip, HOUR_MS);
    if (created.length >= MAX_GUESTS_PER_HOUR)
      throw new HttpException('Za dużo nowych kont z tej sieci. Spróbuj za chwilę.', HttpStatus.TOO_MANY_REQUESTS);
    created.push(Date.now());
    const user: StoredUser = { id: randomUUID(), email: null, name: 'Gość', role: 'user', guest: true, salt: '', hash: '' };
    this.db.data.users.push(user);
    return this.startSession.execute(user);
  }
}
