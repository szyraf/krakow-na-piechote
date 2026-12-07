import { Injectable, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { Accounts } from '../accounts';

/** Administrator from the environment and the public demo account. Safe to send repeatedly. */
export class EnsureSeedUsersCommand extends Request<void> {}

@Injectable()
@Handles(EnsureSeedUsersCommand)
export class EnsureSeedUsersHandler implements RequestHandler<EnsureSeedUsersCommand>, OnModuleInit {
  constructor(
    private readonly db: DatabaseService,
    private readonly accounts: Accounts,
  ) {}

  onModuleInit(): void {
    this.execute();
  }

  execute(_command?: EnsureSeedUsersCommand): void {
    const email = process.env.ADMIN_EMAIL ?? 'admin@krakow.pl';
    const password = process.env.ADMIN_PASSWORD ?? 'admin12345';
    const admin = this.accounts.byEmail(email);
    if (!admin) {
      this.accounts.create({ email, name: 'Administrator', password }, 'admin');
    } else if (!this.accounts.passwordMatches(admin, password) || admin.role !== 'admin') {
      admin.role = 'admin';
      this.accounts.setPassword(admin, password);
    }
    if (!this.accounts.byEmail('demo@krakow.pl'))
      this.accounts.create({ email: 'demo@krakow.pl', name: 'Konto demo', password: 'demo1234' }, 'user');
    this.db.save();
  }
}
