import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { addDays, today } from '../common';
import { testApp } from '../testing';
import { EnsureSeedUsersCommand } from '../auth/handlers/ensure-seed-users.handler';
import { FindSessionUserQuery } from '../auth/handlers/find-session-user.handler';
import { LoginCommand } from '../auth/handlers/login.handler';
import { PlaceOrderCommand } from '../orders/handlers/place-order.handler';
import { ResetDataCommand } from './handlers/reset-data.handler';

test('reset restores seed data, logs everyone out and keeps the seed accounts', () => {
  const { db, send } = testApp();
  send(new EnsureSeedUsersCommand());
  const { token, user } = send(new LoginCommand({ email: 'demo@krakow.pl', password: 'demo1234' }));
  send(new PlaceOrderCommand(user.id, {
    clientOrderId: randomUUID(),
    items: [{ type: 'ticket', offerId: 'smocza-jama-normalny', qty: 2, visitDate: addDays(today(), 7) }],
    payment: { method: 'blik', code: '123456' },
  }));
  send(new ResetDataCommand());
  assert.equal(db.data.orders.length, 0);
  assert.equal(send(new FindSessionUserQuery(token)), null);
  assert.equal(send(new LoginCommand({ email: 'demo@krakow.pl', password: 'demo1234' })).user.name, 'Konto demo');
});
