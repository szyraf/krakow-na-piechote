import { CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Mediator } from '../mediator/mediator';
import type { User } from './auth.contract';
import { FindSessionUserQuery } from './handlers/find-session-user.handler';

type RequestWithUser = { headers: Record<string, string | string[] | undefined>; user?: User };

export function bearerToken(req: RequestWithUser): string {
  const header = req.headers.authorization;
  return typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

/** Requires a session (a guest counts). Puts the user on the request for `@CurrentUser()`. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly mediator: Mediator) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<RequestWithUser>();
    const user = this.mediator.send(new FindSessionUserQuery(bearerToken(req)));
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
