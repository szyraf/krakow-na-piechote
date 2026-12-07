import { Injectable } from '@nestjs/common';
import { EnsureSeedUsersHandler } from '../../auth/handlers/ensure-seed-users.handler';
import { DatabaseService } from '../../database/database.service';

/** Back to seed data. Sessions are part of the data, so everyone is logged out. */
@Injectable()
export class ResetDataHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly ensureSeedUsers: EnsureSeedUsersHandler,
  ) {}

  execute(): void {
    this.db.reset();
    this.ensureSeedUsers.execute();
  }
}
