import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { tokenHash } from '../sessions';

export class LogoutCommand extends Request<void> {
  constructor(readonly token: string) {
    super();
  }
}

@Injectable()
@Handles(LogoutCommand)
export class LogoutHandler implements RequestHandler<LogoutCommand> {
  constructor(private readonly db: DatabaseService) {}

  execute({ token }: LogoutCommand): void {
    const hash = tokenHash(token);
    this.db.data.sessions = this.db.data.sessions.filter((s) => s.tokenHash !== hash);
    this.db.save();
  }
}
