import { Module } from '@nestjs/common';
import { Accounts } from './accounts';
import { AuthController } from './auth.controller';
import { CreateGuestHandler } from './handlers/create-guest.handler';
import { EnsureSeedUsersHandler } from './handlers/ensure-seed-users.handler';
import { FindSessionUserHandler } from './handlers/find-session-user.handler';
import { GetUserNameHandler } from './handlers/get-user-name.handler';
import { LoginHandler } from './handlers/login.handler';
import { LogoutHandler } from './handlers/logout.handler';
import { RegisterHandler } from './handlers/register.handler';
import { StartSessionHandler } from './handlers/start-session.handler';
import { UpgradeGuestHandler } from './handlers/upgrade-guest.handler';

@Module({
  controllers: [AuthController],
  providers: [
    Accounts,
    StartSessionHandler,
    CreateGuestHandler,
    RegisterHandler,
    LoginHandler,
    UpgradeGuestHandler,
    LogoutHandler,
    FindSessionUserHandler,
    EnsureSeedUsersHandler,
    GetUserNameHandler,
  ],
  exports: [
    FindSessionUserHandler, // AuthGuard and AdminGuard in other modules, optional viewer of reviews
    GetUserNameHandler, // author of a review, owner of an order in the admin list
    EnsureSeedUsersHandler, // data reset
  ],
})
export class AuthModule {}
