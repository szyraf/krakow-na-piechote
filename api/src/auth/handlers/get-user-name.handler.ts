import { Injectable } from '@nestjs/common';
import { Accounts } from '../accounts';

/** The name shown next to a user's orders and reviews. */
@Injectable()
export class GetUserNameHandler {
  constructor(private readonly accounts: Accounts) {}

  execute(userId: string): string {
    return this.accounts.byId(userId)?.name ?? 'Usunięte konto';
  }
}
