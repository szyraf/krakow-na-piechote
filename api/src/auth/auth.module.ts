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
import { UpgradeGuestHandler } from './handlers/upgrade-guest.handler';
import { Sessions } from './sessions';

// Other modules reach this one only through the mediator: FindSessionUserQuery (guards, optional viewer),
// GetUserNameQuery (authors and order owners) and EnsureSeedUsersCommand (data reset).
@Module({
  controllers: [AuthController],
  providers: [
    Accounts,
    Sessions,
    CreateGuestHandler,
    RegisterHandler,
    LoginHandler,
    UpgradeGuestHandler,
    LogoutHandler,
    FindSessionUserHandler,
    EnsureSeedUsersHandler,
    GetUserNameHandler,
  ],
})
export class AuthModule {}
