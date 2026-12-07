import { Injectable } from '@nestjs/common';
import { EnsureSeedUsersCommand } from '../../auth/handlers/ensure-seed-users.handler';
import { DatabaseService } from '../../database/database.service';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';

/** Back to seed data. Sessions are part of the data, so everyone is logged out. */
export class ResetDataCommand extends Request<void> {}

@Injectable()
@Handles(ResetDataCommand)
export class ResetDataHandler implements RequestHandler<ResetDataCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediator: Mediator,
  ) {}

  execute(): void {
    this.db.reset();
    this.mediator.send(new EnsureSeedUsersCommand());
  }
}
