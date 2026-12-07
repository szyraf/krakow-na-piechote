import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '../common';
import { Mediator } from '../mediator/mediator';
import type { User } from './auth.contract';
import { AuthGuard, bearerToken, CurrentUser } from './guards';
import { CreateGuestCommand } from './handlers/create-guest.handler';
import { LoginCommand } from './handlers/login.handler';
import { LogoutCommand } from './handlers/logout.handler';
import { RegisterCommand } from './handlers/register.handler';
import { UpgradeGuestCommand } from './handlers/upgrade-guest.handler';

const email = z
  .string()
  .trim()
  .max(120, 'Adres e-mail jest za długi.')
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Podaj poprawny adres e-mail.');

const loginSchema = z.object({ email, password: z.string().min(1, 'Podaj hasło.').max(200, 'Hasło jest za długie.') });

const registrationSchema = z.object({
  email,
  name: z.string().trim().min(1, 'Podaj imię.').max(60, 'Imię może mieć najwyżej 60 znaków.'),
  password: z.string().min(8, 'Hasło musi mieć co najmniej 8 znaków.').max(200, 'Hasło jest za długie.'),
});

@Controller('auth')
export class AuthController {
  constructor(private readonly mediator: Mediator) {}

  @Post('guest')
  guest(@Req() req: { ip: string }) {
    return this.mediator.send(new CreateGuestCommand(req.ip));
  }

  @Post('register')
  register(@Body() body: unknown) {
    return this.mediator.send(new RegisterCommand(parse(registrationSchema, body)));
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown) {
    return this.mediator.send(new LoginCommand(parse(loginSchema, body)));
  }

  @Post('upgrade')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  upgrade(@CurrentUser() user: User, @Body() body: unknown) {
    return { user: this.mediator.send(new UpgradeGuestCommand(user.id, parse(registrationSchema, body))) };
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  logout(@Req() req: Parameters<typeof bearerToken>[0]) {
    this.mediator.send(new LogoutCommand(bearerToken(req)));
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: User) {
    return user;
  }
}
