import { ConflictException, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { Accounts, toPublicUser, type Registration } from '../accounts';
import type { User } from '../auth.contract';

/** Turns a guest into a regular account. The user id stays, so orders and trips are kept. */
export class UpgradeGuestCommand extends Request<User> {
  constructor(
    readonly userId: string,
    readonly input: Registration,
  ) {
    super();
  }
}

@Injectable()
@Handles(UpgradeGuestCommand)
export class UpgradeGuestHandler implements RequestHandler<UpgradeGuestCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly accounts: Accounts,
  ) {}

  execute({ userId, input }: UpgradeGuestCommand): User {
    const user = this.accounts.byId(userId);
    if (!user?.guest) throw new ConflictException('To konto ma już e-mail i hasło.');
    if (this.accounts.byEmail(input.email)) throw new ConflictException('Konto z tym adresem e-mail już istnieje.');
    user.email = input.email;
    user.name = input.name;
    user.guest = false;
    this.accounts.setPassword(user, input.password);
    this.db.save();
    return toPublicUser(user);
  }
}
