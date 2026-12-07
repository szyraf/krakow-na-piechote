import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { Accounts, type Credentials } from '../accounts';
import type { AuthResult } from '../auth.contract';
import { recent } from '../sessions';
import { StartSessionHandler } from './start-session.handler';

const MAX_FAILED_LOGINS = 5;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;

@Injectable()
export class LoginHandler {
  // ponytail: the counter lives in memory: it resets on restart and is not shared between processes.
  private readonly failures = new Map<string, number[]>();

  constructor(
    private readonly accounts: Accounts,
    private readonly startSession: StartSessionHandler,
  ) {}

  execute({ email, password }: Credentials): AuthResult {
    const key = email.toLowerCase();
    const failures = recent(this.failures, key, LOGIN_WINDOW_MS);
    if (failures.length >= MAX_FAILED_LOGINS)
      throw new HttpException('Za dużo nieudanych prób. Spróbuj ponownie za kilka minut.', HttpStatus.TOO_MANY_REQUESTS);
    const user = this.accounts.byEmail(email);
    if (!this.accounts.passwordMatches(user, password) || !user) {
      failures.push(Date.now());
      throw new UnauthorizedException('Nieprawidłowy e-mail lub hasło.');
    }
    this.failures.delete(key);
    return this.startSession.execute(user);
  }
}
