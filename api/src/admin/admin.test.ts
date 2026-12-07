import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { addDays, today } from '../common';
import { testApp } from '../testing';

test('reset restores seed data, logs everyone out and keeps the seed accounts', () => {
  const { admin, auth, orders, db } = testApp();
  auth.ensureSeedUsers.execute();
  const { token, user } = auth.login.execute({ email: 'demo@krakow.pl', password: 'demo1234' });
  orders.place.execute(user.id, {
    clientOrderId: randomUUID(),
    items: [{ type: 'ticket', offerId: 'smocza-jama-normalny', qty: 2, visitDate: addDays(today(), 7) }],
    payment: { method: 'blik', code: '123456' },
  });
  admin.reset.execute();
  assert.equal(db.data.orders.length, 0);
  assert.equal(auth.findSessionUser.execute(token), null);
  assert.equal(auth.login.execute({ email: 'demo@krakow.pl', password: 'demo1234' }).user.name, 'Konto demo');
});
