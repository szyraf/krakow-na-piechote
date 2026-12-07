import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { addDays, longDate, today, weekdayOf } from '../common';
import type { IsoDate, Weekday } from '../shared.contract';
import { testApp } from '../testing';
import type { OrderItemInput } from './orders.contract';
import { CancelOrderCommand } from './handlers/cancel-order.handler';
import { CheckTicketQuery } from './handlers/check-ticket.handler';
import { EnsureSeedUsersCommand } from '../auth/handlers/ensure-seed-users.handler';
import { GetOrderQuery } from './handlers/get-order.handler';
import { GetSalesSummaryQuery } from './handlers/get-sales-summary.handler';
import { ListAdminOrdersQuery } from './handlers/list-admin-orders.handler';
import { ListOrdersQuery } from './handlers/list-orders.handler';
import { LoginCommand } from '../auth/handlers/login.handler';
import { PlaceOrderCommand } from './handlers/place-order.handler';
import { SetMarkupCommand } from '../tickets/handlers/set-markup.handler';
import { UpdateAttractionCommand } from '../attractions/handlers/update-attraction.handler';
import { UpdateOfferCommand } from '../tickets/handlers/update-offer.handler';

function setup() {
  const app = testApp();
  app.db.data.settings.markupPercent = 20;
  return app;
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
  const { db, send } = setup();
  const created = send(new PlaceOrderCommand('u1', order([ticket(IN_A_WEEK, 3)])));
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
  assert.deepEqual(send(new CheckTicketQuery(created.tickets[0].code)), {
    valid: true,
    title: 'Smocza Jama: bilet normalny',
    visitDate: IN_A_WEEK,
    status: 'paid',
  });
  assert.throws(() => send(new CheckTicketQuery('nie-ma-takiego')), NotFoundException);
});

test('changing the markup after a purchase does not change the order', () => {
  const { send } = setup();
  const before = send(new PlaceOrderCommand('u1', order([ticket()])));
  send(new SetMarkupCommand(50));
  assert.deepEqual(send(new GetOrderQuery('u1', before.id)), before);
  assert.equal(send(new PlaceOrderCommand('u1', order([ticket()]))).lines[0].unitPrice, 1500);
});

test('another user gets 404', () => {
  const { send } = setup();
  const { id } = send(new PlaceOrderCommand('u1', order([ticket()])));
  assert.throws(() => send(new GetOrderQuery('u2', id)), NotFoundException);
  assert.throws(() => send(new CancelOrderCommand('u2', id)), NotFoundException);
  assert.deepEqual(send(new ListOrdersQuery('u2')), []);
});

test('code 000000 gives a failed order without tickets, and it stays in the history', () => {
  const { send } = setup();
  const failed = send(new PlaceOrderCommand('u1', order([ticket()], '000000')));
  assert.equal(failed.status, 'failed');
  assert.deepEqual(failed.tickets, []);
  assert.equal(failed.cancellableUntil, null);
  const paid = send(new PlaceOrderCommand('u1', order([ticket()])));
  assert.deepEqual(send(new ListOrdersQuery('u1')).map((o) => o.id), [paid.id, failed.id]);
});

test('a repeated clientOrderId returns the same order', () => {
  const { db, send } = setup();
  const input = order([ticket()]);
  assert.equal(send(new PlaceOrderCommand('u1', input)).id, send(new PlaceOrderCommand('u1', input)).id);
  assert.equal(db.data.orders.length, 1);
});

test('a ticket for a free day, a closed day, a past date or an unavailable offer is rejected with 400', () => {
  const { db, send } = setup();
  const museum = (visitDate: IsoDate): OrderItemInput => ({ type: 'ticket', offerId: 'muzeum-narodowe-normalny', qty: 1, visitDate });
  assert.throws(() => send(new PlaceOrderCommand('u1', order([museum(next(2))]))), {
    name: BadRequestException.name,
    message: 'W tym dniu wstęp jest bezpłatny, bilet nie jest potrzebny',
  });
  assert.throws(() => send(new PlaceOrderCommand('u1', order([museum(next(1))]))), {
    name: BadRequestException.name,
    message: 'W tym dniu atrakcja jest nieczynna',
  });
  assert.throws(() => send(new PlaceOrderCommand('u1', order([ticket(addDays(today(), -1))]))), BadRequestException);
  assert.throws(() => send(new PlaceOrderCommand('u1', order([ticket(addDays(today(), 366))]))), BadRequestException);
  send(new UpdateOfferCommand('barbakan-normalny', { active: false }));
  assert.throws(
    () => send(new PlaceOrderCommand('u1', order([{ type: 'ticket', offerId: 'barbakan-normalny', qty: 1, visitDate: IN_A_WEEK }]))),
    BadRequestException,
  );
  send(new UpdateAttractionCommand('smocza-jama', { status: 'closed' }));
  assert.throws(() => send(new PlaceOrderCommand('u1', order([ticket()]))), BadRequestException);
  assert.equal(db.data.orders.length, 0);
});

test('cancelling on the day of the visit gives 409, a day earlier it works once', () => {
  const { send } = setup();
  const sameDay = send(new PlaceOrderCommand('u1', order([ticket(today())])));
  assert.throws(() => send(new CancelOrderCommand('u1', sameDay.id)), {
    name: ConflictException.name,
    message: 'Anulować można najpóźniej dzień przed wizytą',
  });
  const tomorrow = send(new PlaceOrderCommand('u1', order([ticket(addDays(today(), 1))])));
  const cancelled = send(new CancelOrderCommand('u1', tomorrow.id));
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.cancellableUntil, null);
  assert.equal(send(new CheckTicketQuery(tomorrow.tickets[0].code)).valid, false);
  assert.throws(() => send(new CancelOrderCommand('u1', tomorrow.id)), ConflictException);
  const failed = send(new PlaceOrderCommand('u1', order([ticket()], '000000')));
  assert.throws(() => send(new CancelOrderCommand('u1', failed.id)), ConflictException);
});

test('an insurance line is priced per person and day, a family plan per day only, and gets no ticket', () => {
  const { db, send } = setup();
  const start = addDays(today(), 3);
  const created = send(new PlaceOrderCommand(
    'u1',
    order([
      ticket(),
      { type: 'insurance', planId: 'basic', people: 3, days: 2, startDate: start },
      { type: 'insurance', planId: 'family', people: 5, days: 2, startDate: start },
    ]),
  ));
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

test('sales result: revenue minus cost equals profit, only paid orders count', () => {
  const { send } = setup();
  send(new EnsureSeedUsersCommand());
  const user = send(new LoginCommand({ email: 'demo@krakow.pl', password: 'demo1234' })).user;
  const dragonDen = ticket(IN_A_WEEK, 2);
  const policy: OrderItemInput = { type: 'insurance', planId: 'basic', people: 2, days: 1, startDate: IN_A_WEEK };
  send(new PlaceOrderCommand(user.id, order([dragonDen, policy])));
  send(new PlaceOrderCommand(user.id, order([dragonDen], '000000')));
  const cancelled = send(new PlaceOrderCommand(user.id, order([dragonDen])));
  send(new CancelOrderCommand(user.id, cancelled.id));

  const summary = send(new GetSalesSummaryQuery());
  assert.equal(summary.paidOrders, 1);
  assert.equal(summary.failedOrders, 1);
  assert.equal(summary.cancelledOrders, 1);
  assert.equal(summary.revenue, 2400 + 1200);
  assert.equal(summary.cost, 2000 + 1000);
  assert.equal(summary.revenue - summary.cost, summary.profit);
  assert.equal(summary.markupPercent, 20);
  assert.deepEqual(summary.byAttraction, [
    { name: 'Smocza Jama', tickets: 2, revenue: 2400, profit: 400 },
    { name: 'Ubezpieczenia', tickets: 1, revenue: 1200, profit: 200 },
  ]);

  const list = send(new ListAdminOrdersQuery());
  assert.deepEqual(list.map((o) => o.status), ['cancelled', 'failed', 'paid']);
  assert.equal(list[2].userName, 'Konto demo');
  assert.equal(list[2].cost, 3000);
  assert.equal(list[2].profit, 600);
  assert.equal(list[1].profit, 0);
});
