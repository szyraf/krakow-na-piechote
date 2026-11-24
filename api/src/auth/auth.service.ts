import {
  CanActivate,
  ConflictException,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { AuthResult, User } from '../contract';
import { DatabaseService } from '../database/database.service';
import type { StoredUser } from '../database/tables';

const SESSION_DAYS = 30;
const MAX_FAILED_LOGINS = 5;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
// High on purpose: a whole lecture hall shares one public IP address.
const MAX_GUESTS_PER_HOUR = 300;
const HOUR_MS = 60 * 60 * 1000;

export type Credentials = { email: string; password: string };
export type Registration = Credentials & { name: string };

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const hashPassword = (password: string, salt: string) => scryptSync(password, salt, 64);

function toPublic({ id, email, name, role, guest }: StoredUser): User {
  return { id, email, name, role, guest };
}

@Injectable()
export class AuthService implements OnModuleInit {
  // ponytail: attempt counters live in memory: they reset on restart and are not shared between processes.
  private readonly failedLogins = new Map<string, number[]>();
  private readonly guestCreations = new Map<string, number[]>();

  constructor(private readonly db: DatabaseService) {}

  onModuleInit(): void {
    this.ensureSeedUsers();
  }

  /** Administrator from the environment and the public demo account. Safe to call repeatedly. */
  ensureSeedUsers(): void {
    const email = process.env.ADMIN_EMAIL ?? 'admin@krakow.pl';
    const password = process.env.ADMIN_PASSWORD ?? 'admin12345';
    const admin = this.byEmail(email);
    if (!admin) {
      this.create({ email, name: 'Administrator', password }, 'admin');
    } else if (!this.passwordMatches(admin, password) || admin.role !== 'admin') {
      admin.role = 'admin';
      this.setPassword(admin, password);
    }
    if (!this.byEmail('demo@krakow.pl')) this.create({ email: 'demo@krakow.pl', name: 'Konto demo', password: 'demo1234' }, 'user');
    this.db.save();
  }

  guest(ip: string): AuthResult {
    if (this.recent(this.guestCreations, ip, HOUR_MS).length >= MAX_GUESTS_PER_HOUR)
      throw new HttpException('Za dużo nowych kont z tej sieci. Spróbuj za chwilę.', HttpStatus.TOO_MANY_REQUESTS);
    this.guestCreations.get(ip)!.push(Date.now());
    const user: StoredUser = { id: randomUUID(), email: null, name: 'Gość', role: 'user', guest: true, salt: '', hash: '' };
    this.db.data.users.push(user);
    return this.startSession(user);
  }

  register(input: Registration): AuthResult {
    if (this.byEmail(input.email)) throw new ConflictException('Konto z tym adresem e-mail już istnieje.');
    return this.startSession(this.create(input, 'user'));
  }

  login({ email, password }: Credentials): AuthResult {
    const key = email.toLowerCase();
    const failures = this.recent(this.failedLogins, key, LOGIN_WINDOW_MS);
    if (failures.length >= MAX_FAILED_LOGINS)
      throw new HttpException('Za dużo nieudanych prób. Spróbuj ponownie za kilka minut.', HttpStatus.TOO_MANY_REQUESTS);
    const user = this.byEmail(email);
    if (!this.passwordMatches(user, password) || !user) {
      failures.push(Date.now());
      throw new UnauthorizedException('Nieprawidłowy e-mail lub hasło.');
    }
    this.failedLogins.delete(key);
    return this.startSession(user);
  }

  /** Turns a guest into a regular account. The user id stays, so orders and trips are kept. */
  upgrade(userId: string, input: Registration): User {
    const user = this.db.data.users.find((u) => u.id === userId);
    if (!user?.guest) throw new ConflictException('To konto ma już e-mail i hasło.');
    if (this.byEmail(input.email)) throw new ConflictException('Konto z tym adresem e-mail już istnieje.');
    user.email = input.email;
    user.name = input.name;
    user.guest = false;
    this.setPassword(user, input.password);
    this.db.save();
    return toPublic(user);
  }

  logout(token: string): void {
    const tokenHash = sha256(token);
    this.db.data.sessions = this.db.data.sessions.filter((s) => s.tokenHash !== tokenHash);
    this.db.save();
  }

  userForToken(token: string): User | null {
    if (!token) return null;
    const session = this.db.data.sessions.find((s) => s.tokenHash === sha256(token));
    if (!session || session.expiresAt < new Date().toISOString()) return null;
    const user = this.db.data.users.find((u) => u.id === session.userId);
    return user ? toPublic(user) : null;
  }

  userName(userId: string): string {
    return this.db.data.users.find((u) => u.id === userId)?.name ?? 'Usunięte konto';
  }

  private byEmail(email: string): StoredUser | undefined {
    const wanted = email.toLowerCase();
    return this.db.data.users.find((u) => u.email?.toLowerCase() === wanted);
  }

  private create({ email, name, password }: Registration, role: User['role']): StoredUser {
    const user: StoredUser = { id: randomUUID(), email, name, role, guest: false, salt: '', hash: '' };
    this.setPassword(user, password);
    this.db.data.users.push(user);
    return user;
  }

  private setPassword(user: StoredUser, password: string): void {
    user.salt = randomBytes(16).toString('hex');
    user.hash = hashPassword(password, user.salt).toString('hex');
  }

  /** Hashes the password even when there is no such user, so the response time does not reveal which addresses exist. */
  private passwordMatches(user: StoredUser | undefined, password: string): boolean {
    const stored = Buffer.from(user?.hash ?? '', 'hex');
    const given = hashPassword(password, user?.salt ?? 'no-such-user');
    return stored.length === given.length && timingSafeEqual(stored, given);
  }

  /** Only the hash of the token is stored: a leaked data file does not give access to live sessions. */
  private startSession(user: StoredUser): AuthResult {
    const token = randomBytes(32).toString('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * HOUR_MS).toISOString();
    this.db.data.sessions = this.db.data.sessions.filter((s) => s.expiresAt > now.toISOString());
    this.db.data.sessions.push({ tokenHash: sha256(token), userId: user.id, expiresAt });
    this.db.save();
    return { token, user: toPublic(user) };
  }

  /** Timestamps for `key` newer than the window. The returned array is the stored one: push to record a new event. */
  private recent(log: Map<string, number[]>, key: string, windowMs: number): number[] {
    const cutoff = Date.now() - windowMs;
    const kept = (log.get(key) ?? []).filter((t) => t > cutoff);
    log.set(key, kept);
    return kept;
  }
}

type RequestWithUser = { headers: Record<string, string | string[] | undefined>; user?: User };

export function bearerToken(req: RequestWithUser): string {
  const header = req.headers.authorization;
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

/** Requires a session (a guest counts). Puts the user on the request for `@CurrentUser()`. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const user = this.auth.userForToken(bearerToken(req));
    if (!user) throw new UnauthorizedException('Zaloguj się, aby kontynuować.');
    req.user = user;
    return true;
  }
}

@Injectable()
export class AdminGuard extends AuthGuard {
  canActivate(context: ExecutionContext): boolean {
    super.canActivate(context);
    if (context.switchToHttp().getRequest<RequestWithUser>().user?.role !== 'admin')
      throw new ForbiddenException('Ta część jest dostępna tylko dla administratora.');
    return true;
  }
}

/** The user set by `AuthGuard`. Use only on routes behind a guard. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<RequestWithUser>().user,
);
