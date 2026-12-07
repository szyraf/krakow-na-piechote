import { Injectable } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { Accounts } from '../accounts';

/** The name shown next to a user's orders and reviews. */
export class GetUserNameQuery extends Request<string> {
  constructor(readonly userId: string) {
    super();
  }
}

@Injectable()
@Handles(GetUserNameQuery)
export class GetUserNameHandler implements RequestHandler<GetUserNameQuery> {
  constructor(private readonly accounts: Accounts) {}

  execute({ userId }: GetUserNameQuery): string {
    return this.accounts.byId(userId)?.name ?? 'Usunięte konto';
  }
}
