import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { tokenHash } from '../sessions';

@Injectable()
export class LogoutHandler {
  constructor(private readonly db: DatabaseService) {}

  execute(token: string): void {
    const hash = tokenHash(token);
    this.db.data.sessions = this.db.data.sessions.filter((s) => s.tokenHash !== hash);
    this.db.save();
  }
}
