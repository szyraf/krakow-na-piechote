import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AttractionsService } from '../attractions/attractions.service';
import { addDays, longDate, today, weekdayOf } from '../common';
import type { IsoDate, OrderItemInput, Weekday } from '../contract';
import { testDb } from '../database/testing';
import { InsuranceService } from '../insurance/insurance.service';
import { TicketsService } from '../tickets/tickets.service';
import { OrdersService } from './orders.service';

function setup() {
  const db = testDb();
  db.data.settings.markupPercent = 20;
  const attractions = new AttractionsService(db);
  const tickets = new TicketsService(db, attractions);
  const orders = new OrdersService(db, attractions, tickets, new InsuranceService(db));
  return { db, attractions, tickets, orders };
}

function next(weekday: Weekday): IsoDate {
  let date = addDays(today(), 1);
  while (weekdayOf(date) !== weekday) date = addDays(date, 1);
  return date;
}
const IN_A_WEEK = addDays(today(), 7);
const ticket = (visitDate = IN_A_WEEK, qty = 2): OrderItemInput => ({
  type: 'ticket',
  offerId: 'smocza-jama-normalny',
  qty,
  visitDate,
});
const order = (items: OrderItemInput[], code = '123456') => ({
  clientOrderId: randomUUID(),
  items,
  payment: { method: 'blik' as const, code },
});

test('a paid order gets one ticket per piece, a number and server-side prices', () => {
  const { orders, db } = setup();
  const created = orders.create('u1', order([ticket(IN_A_WEEK, 3)]));
  assert.equal(created.status, 'paid');
  assert.match(created.number, /^KRK-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/);
  assert.equal(created.total, 3600);
  assert.deepEqual(created.lines[0], {
    type: 'ticket',
    title: 'Smocza Jama: bilet normalny',
    details: `3 szt., wizyta ${longDate(IN_A_WEEK)}`,
    attractionSlug: 'smocza-jama',
    visitDate: IN_A_WEEK,
    qty: 3,
    unitPrice: 1200,
    total: 3600,
    conditions: 'Dla dorosłych.',
  });
  assert.equal(created.tickets.length, 3);
  assert.equal(new Set(created.tickets.map((t) => t.code)).size, 3);
  assert.equal(created.cancellableUntil, addDays(IN_A_WEEK, -1));
  assert.equal('userId' in created || 'clientOrderId' in created, false);
  assert.equal(db.data.orders[0].lines[0].unitCost, 1000);
  assert.deepEqual(orders.checkTicket(created.tickets[0].code), {
    valid: true,
    title: 'Smocza Jama: bilet normalny',
    visitDate: IN_A_WEEK,
    status: 'paid',
  });
  assert.throws(() => orders.checkTicket('nie-ma-takiego'), NotFoundException);
});

test('changing the markup after a purchase does not change the order', () => {
  const { orders, tickets } = setup();
  const before = orders.create('u1', order([ticket()]));
  tickets.setMarkup(50);
  assert.deepEqual(orders.get('u1', before.id), before);
  assert.equal(orders.create('u1', order([ticket()])).lines[0].unitPrice, 1500);
});

test('another user gets 404', () => {
  const { orders } = setup();
  const { id } = orders.create('u1', order([ticket()]));
  assert.throws(() => orders.get('u2', id), NotFoundException);
  assert.throws(() => orders.cancel('u2', id), NotFoundException);
  assert.deepEqual(orders.list('u2'), []);
});

test('code 000000 gives a failed order without tickets, and it stays in the history', () => {
  const { orders } = setup();
  const failed = orders.create('u1', order([ticket()], '000000'));
  assert.equal(failed.status, 'failed');
  assert.deepEqual(failed.tickets, []);
  assert.equal(failed.cancellableUntil, null);
  const paid = orders.create('u1', order([ticket()]));
  assert.deepEqual(orders.list('u1').map((o) => o.id), [paid.id, failed.id]);
});

test('a repeated clientOrderId returns the same order', () => {
  const { orders, db } = setup();
  const input = order([ticket()]);
  assert.equal(orders.create('u1', input).id, orders.create('u1', input).id);
  assert.equal(db.data.orders.length, 1);
});

test('a ticket for a free day, a closed day, a past date or an unavailable offer is rejected with 400', () => {
  const { orders, tickets, attractions, db } = setup();
  const museum = (visitDate: IsoDate): OrderItemInput => ({ type: 'ticket', offerId: 'muzeum-narodowe-normalny', qty: 1, visitDate });
  assert.throws(() => orders.create('u1', order([museum(next(2))])), {
    name: BadRequestException.name,
    message: 'W tym dniu wstęp jest bezpłatny, bilet nie jest potrzebny',
  });
  assert.throws(() => orders.create('u1', order([museum(next(1))])), {
    name: BadRequestException.name,
    message: 'W tym dniu atrakcja jest nieczynna',
  });
  assert.throws(() => orders.create('u1', order([ticket(addDays(today(), -1))])), BadRequestException);
  assert.throws(() => orders.create('u1', order([ticket(addDays(today(), 366))])), BadRequestException);
  tickets.updateOffer('barbakan-normalny', { active: false });
  assert.throws(
    () => orders.create('u1', order([{ type: 'ticket', offerId: 'barbakan-normalny', qty: 1, visitDate: IN_A_WEEK }])),
    BadRequestException,
  );
  attractions.update('smocza-jama', { status: 'closed' });
  assert.throws(() => orders.create('u1', order([ticket()])), BadRequestException);
  assert.equal(db.data.orders.length, 0);
});

test('cancelling on the day of the visit gives 409, a day earlier it works once', () => {
  const { orders } = setup();
  const sameDay = orders.create('u1', order([ticket(today())]));
  assert.throws(() => orders.cancel('u1', sameDay.id), {
    name: ConflictException.name,
    message: 'Anulować można najpóźniej dzień przed wizytą',
  });
  const tomorrow = orders.create('u1', order([ticket(addDays(today(), 1))]));
  const cancelled = orders.cancel('u1', tomorrow.id);
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.cancellableUntil, null);
  assert.equal(orders.checkTicket(tomorrow.tickets[0].code).valid, false);
  assert.throws(() => orders.cancel('u1', tomorrow.id), ConflictException);
  const failed = orders.create('u1', order([ticket()], '000000'));
  assert.throws(() => orders.cancel('u1', failed.id), ConflictException);
});

test('an insurance line is priced per person and day, a family plan per day only, and gets no ticket', () => {
  const { orders, db } = setup();
  const start = addDays(today(), 3);
  const created = orders.create(
    'u1',
    order([
      ticket(),
      { type: 'insurance', planId: 'basic', people: 3, days: 2, startDate: start },
      { type: 'insurance', planId: 'family', people: 5, days: 2, startDate: start },
    ]),
  );
  assert.deepEqual(created.lines[1], {
    type: 'insurance',
    title: 'Ubezpieczenie Podstawowe',
    details: `3 os., 2 dni, od ${longDate(start)}`,
    attractionSlug: null,
    visitDate: start,
    qty: 1,
    unitPrice: 3600,
    total: 3600,
    conditions: 'Obejmuje: Koszty leczenia, Następstwa nieszczęśliwych wypadków',
  });
  assert.equal(created.lines[2].total, 6000);
  assert.equal(created.total, 2400 + 3600 + 6000);
  assert.equal(created.tickets.length, 2);
  assert.equal(created.cancellableUntil, addDays(start, -1));
  assert.deepEqual(db.data.orders[0].lines.map((l) => l.unitCost), [1000, 3000, 5000]);
});
