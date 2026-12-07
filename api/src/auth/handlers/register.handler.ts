import { ConflictException, Injectable } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { Accounts, type Registration } from '../accounts';
import type { AuthResult } from '../auth.contract';
import { Sessions } from '../sessions';

export class RegisterCommand extends Request<AuthResult> {
  constructor(readonly input: Registration) {
    super();
  }
}

@Injectable()
@Handles(RegisterCommand)
export class RegisterHandler implements RequestHandler<RegisterCommand> {
  constructor(
    private readonly accounts: Accounts,
    private readonly sessions: Sessions,
  ) {}

  execute({ input }: RegisterCommand): AuthResult {
    if (this.accounts.byEmail(input.email)) throw new ConflictException('Konto z tym adresem e-mail już istnieje.');
    return this.sessions.start(this.accounts.create(input, 'user'));
  }
}
