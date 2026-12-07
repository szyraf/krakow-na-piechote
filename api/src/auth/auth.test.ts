import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConflictException, HttpException, UnauthorizedException } from '@nestjs/common';
import { testApp } from '../testing';
import { CreateGuestCommand } from './handlers/create-guest.handler';
import { EnsureSeedUsersCommand } from './handlers/ensure-seed-users.handler';
import { FindSessionUserQuery } from './handlers/find-session-user.handler';
import { LoginCommand } from './handlers/login.handler';
import { LogoutCommand } from './handlers/logout.handler';
import { RegisterCommand } from './handlers/register.handler';
import { UpgradeGuestCommand } from './handlers/upgrade-guest.handler';

function setup() {
  const app = testApp();
  app.send(new EnsureSeedUsersCommand());
  return app;
}

test('wrong password is rejected with 401', () => {
  const { send } = setup();
  assert.throws(() => send(new LoginCommand({ email: 'demo@krakow.pl', password: 'zle-haslo' })), UnauthorizedException);
  assert.equal(send(new LoginCommand({ email: 'DEMO@krakow.pl', password: 'demo1234' })).user.name, 'Konto demo');
});

test('an e-mail can be registered only once, regardless of letter case', () => {
  const { send } = setup();
  send(new RegisterCommand({ email: 'ala@example.com', name: 'Ala', password: 'dlugiehaslo' }));
  assert.throws(() => send(new RegisterCommand({ email: 'ALA@example.com', name: 'Ala 2', password: 'dlugiehaslo' })), ConflictException);
});

test('the sixth failed login in a row is blocked with 429', () => {
  const { send } = setup();
  const attempt = () => send(new LoginCommand({ email: 'demo@krakow.pl', password: 'zle-haslo' }));
  for (let i = 0; i < 5; i++) assert.throws(attempt, UnauthorizedException);
  assert.throws(attempt, (e: unknown) => e instanceof HttpException && e.getStatus() === 429);
  // The lock also stops the correct password.
  assert.throws(() => send(new LoginCommand({ email: 'demo@krakow.pl', password: 'demo1234' })), HttpException);
});

test('upgrading a guest keeps the user id', () => {
  const { send } = setup();
  const guest = send(new CreateGuestCommand('10.0.0.1'));
  assert.equal(guest.user.guest, true);
  const upgraded = send(new UpgradeGuestCommand(guest.user.id, { email: 'gosc@example.com', name: 'Ola', password: 'dlugiehaslo' }));
  assert.equal(upgraded.id, guest.user.id);
  assert.equal(upgraded.guest, false);
  assert.equal(send(new FindSessionUserQuery(guest.token))?.email, 'gosc@example.com');
  assert.throws(() => send(new UpgradeGuestCommand(guest.user.id, { email: 'inny@example.com', name: 'Ola', password: 'dlugiehaslo' })), ConflictException);
});

test('sessions store only a hash of the token, and logout ends the session', () => {
  const { db, send } = setup();
  const { token } = send(new CreateGuestCommand('10.0.0.2'));
  assert.equal(JSON.stringify(db.data.sessions).includes(token), false);
  assert.ok(send(new FindSessionUserQuery(token)));
  send(new LogoutCommand(token));
  assert.equal(send(new FindSessionUserQuery(token)), null);
});

test('the administrator password follows the environment variable', () => {
  const { send } = setup();
  process.env.ADMIN_PASSWORD = 'nowe-haslo-admina';
  // The administrator already exists: seeding again must change its password.
  send(new EnsureSeedUsersCommand());
  assert.equal(send(new LoginCommand({ email: 'admin@krakow.pl', password: 'nowe-haslo-admina' })).user.role, 'admin');
  delete process.env.ADMIN_PASSWORD;
});
