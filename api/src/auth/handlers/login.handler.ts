import { HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { Accounts, type Credentials } from '../accounts';
import type { AuthResult } from '../auth.contract';
import { recent, Sessions } from '../sessions';

const MAX_FAILED_LOGINS = 5;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;

export class LoginCommand extends Request<AuthResult> {
  constructor(readonly credentials: Credentials) {
    super();
  }
}

@Injectable()
@Handles(LoginCommand)
export class LoginHandler implements RequestHandler<LoginCommand> {
  // ponytail: the counter lives in memory: it resets on restart and is not shared between processes.
  private readonly failures = new Map<string, number[]>();

  constructor(
    private readonly accounts: Accounts,
    private readonly sessions: Sessions,
  ) {}

  execute({ credentials: { email, password } }: LoginCommand): AuthResult {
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
    return this.sessions.start(user);
  }
}
