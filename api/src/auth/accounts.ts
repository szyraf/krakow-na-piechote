import { Injectable } from '@nestjs/common';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseService } from '../database/database.service';
import type { StoredUser } from '../database/tables';
import type { User } from './auth.contract';

export type Credentials = { email: string; password: string };
export type Registration = Credentials & { name: string };

const hashPassword = (password: string, salt: string) => scryptSync(password, salt, 64);

export function toPublicUser({ id, email, name, role, guest }: StoredUser): User {
  return { id, email, name, role, guest };
}

/** User rows and their passwords. Internal to the auth module: other modules use its handlers. */
@Injectable()
export class Accounts {
  constructor(private readonly db: DatabaseService) {}

  byId(id: string): StoredUser | undefined {
    return this.db.data.users.find((u) => u.id === id);
  }

  byEmail(email: string): StoredUser | undefined {
    const wanted = email.toLowerCase();
    return this.db.data.users.find((u) => u.email?.toLowerCase() === wanted);
  }

  /** Adds the row. The caller saves the database. */
  create({ email, name, password }: Registration, role: User['role']): StoredUser {
    const user: StoredUser = { id: randomUUID(), email, name, role, guest: false, salt: '', hash: '' };
    this.setPassword(user, password);
    this.db.data.users.push(user);
    return user;
  }

  setPassword(user: StoredUser, password: string): void {
    user.salt = randomBytes(16).toString('hex');
    user.hash = hashPassword(password, user.salt).toString('hex');
  }

  /** Hashes the password even when there is no such user, so the response time does not reveal which addresses exist. */
  passwordMatches(user: StoredUser | undefined, password: string): boolean {
    const stored = Buffer.from(user?.hash ?? '', 'hex');
    const given = hashPassword(password, user?.salt ?? 'no-such-user');
    return stored.length === given.length && timingSafeEqual(stored, given);
  }
}
