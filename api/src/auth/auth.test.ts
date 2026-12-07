import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConflictException, HttpException, UnauthorizedException } from '@nestjs/common';
import { testApp } from '../testing';

function setup() {
  const { db, auth } = testApp();
  auth.ensureSeedUsers.execute();
  return { db, auth };
}

test('wrong password is rejected with 401', () => {
  const { auth } = setup();
  assert.throws(() => auth.login.execute({ email: 'demo@krakow.pl', password: 'zle-haslo' }), UnauthorizedException);
  assert.equal(auth.login.execute({ email: 'DEMO@krakow.pl', password: 'demo1234' }).user.name, 'Konto demo');
});

test('an e-mail can be registered only once, regardless of letter case', () => {
  const { auth } = setup();
  auth.register.execute({ email: 'ala@example.com', name: 'Ala', password: 'dlugiehaslo' });
  assert.throws(() => auth.register.execute({ email: 'ALA@example.com', name: 'Ala 2', password: 'dlugiehaslo' }), ConflictException);
});

test('the sixth failed login in a row is blocked with 429', () => {
  const { auth } = setup();
  const attempt = () => auth.login.execute({ email: 'demo@krakow.pl', password: 'zle-haslo' });
  for (let i = 0; i < 5; i++) assert.throws(attempt, UnauthorizedException);
  assert.throws(attempt, (e: unknown) => e instanceof HttpException && e.getStatus() === 429);
  // The lock also stops the correct password.
  assert.throws(() => auth.login.execute({ email: 'demo@krakow.pl', password: 'demo1234' }), HttpException);
});

test('upgrading a guest keeps the user id', () => {
  const { auth } = setup();
  const guest = auth.createGuest.execute('10.0.0.1');
  assert.equal(guest.user.guest, true);
  const upgraded = auth.upgradeGuest.execute(guest.user.id, { email: 'gosc@example.com', name: 'Ola', password: 'dlugiehaslo' });
  assert.equal(upgraded.id, guest.user.id);
  assert.equal(upgraded.guest, false);
  assert.equal(auth.findSessionUser.execute(guest.token)?.email, 'gosc@example.com');
  assert.throws(() => auth.upgradeGuest.execute(guest.user.id, { email: 'inny@example.com', name: 'Ola', password: 'dlugiehaslo' }), ConflictException);
});

test('sessions store only a hash of the token, and logout ends the session', () => {
  const { db, auth } = setup();
  const { token } = auth.createGuest.execute('10.0.0.2');
  assert.equal(JSON.stringify(db.data.sessions).includes(token), false);
  assert.ok(auth.findSessionUser.execute(token));
  auth.logout.execute(token);
  assert.equal(auth.findSessionUser.execute(token), null);
});

test('the administrator password follows the environment variable', () => {
  const { auth } = setup();
  process.env.ADMIN_PASSWORD = 'nowe-haslo-admina';
  // The administrator already exists: seeding again must change its password.
  auth.ensureSeedUsers.execute();
  assert.equal(auth.login.execute({ email: 'admin@krakow.pl', password: 'nowe-haslo-admina' }).user.role, 'admin');
  delete process.env.ADMIN_PASSWORD;
});
