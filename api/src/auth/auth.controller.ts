import { Body, Controller, Get, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '../common';
import type { User } from '../contract';
import { AuthGuard, AuthService, bearerToken, CurrentUser } from './auth.service';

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
  constructor(private readonly auth: AuthService) {}

  @Post('guest')
  guest(@Req() req: { ip: string }) {
    return this.auth.guest(req.ip);
  }

  @Post('register')
  register(@Body() body: unknown) {
    return this.auth.register(parse(registrationSchema, body));
  }

  @Post('login')
  @HttpCode(200)
  login(@Body() body: unknown) {
    return this.auth.login(parse(loginSchema, body));
  }

  @Post('upgrade')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  upgrade(@CurrentUser() user: User, @Body() body: unknown) {
    return { user: this.auth.upgrade(user.id, parse(registrationSchema, body)) };
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  logout(@Req() req: Parameters<typeof bearerToken>[0]) {
    this.auth.logout(bearerToken(req));
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: User) {
    return user;
  }
}
