import { ConflictException, Injectable } from '@nestjs/common';
import { Accounts, type Registration } from '../accounts';
import type { AuthResult } from '../auth.contract';
import { StartSessionHandler } from './start-session.handler';

@Injectable()
export class RegisterHandler {
  constructor(
    private readonly accounts: Accounts,
    private readonly startSession: StartSessionHandler,
  ) {}

  execute(input: Registration): AuthResult {
    if (this.accounts.byEmail(input.email)) throw new ConflictException('Konto z tym adresem e-mail już istnieje.');
    return this.startSession.execute(this.accounts.create(input, 'user'));
  }
}
