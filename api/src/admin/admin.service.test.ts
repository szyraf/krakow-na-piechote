import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { BadGatewayException, BadRequestException, NotFoundException } from '@nestjs/common';
import { AttractionsService } from '../attractions/attractions.service';
import { AuthService } from '../auth/auth.service';
import { addDays, today } from '../common';
import type { OrderItemInput } from '../contract';
import { testDb } from '../database/testing';
import { InsuranceService } from '../insurance/insurance.service';
import { OrdersService } from '../orders/orders.service';
import { TicketsService } from '../tickets/tickets.service';
import { AdminService } from './admin.service';

function setup() {
  const db = testDb();
  db.data.settings.markupPercent = 20;
  const auth = new AuthService(db);
  auth.ensureSeedUsers();
  const attractions = new AttractionsService(db);
  const tickets = new TicketsService(db, attractions);
  const orders = new OrdersService(db, attractions, tickets, new InsuranceService(db));
  return { db, auth, attractions, tickets, orders, admin: new AdminService(db, auth, attractions, tickets, orders) };
}

const IN_A_WEEK = addDays(today(), 7);
const order = (items: OrderItemInput[], code = '123456') => ({
  clientOrderId: randomUUID(),
  items,
  payment: { method: 'blik' as const, code },
});
const dragonDen: OrderItemInput = { type: 'ticket', offerId: 'smocza-jama-normalny', qty: 2, visitDate: IN_A_WEEK };
const policy: OrderItemInput = { type: 'insurance', planId: 'basic', people: 2, days: 1, startDate: IN_A_WEEK };

/** Replaces the global fetch for one test with a canned Wikipedia answer. */
function stubFetch(t: { after(fn: () => void): void }, respond: () => Promise<Response>) {
  const original = globalThis.fetch;
  globalThis.fetch = respond;
  t.after(() => {
    globalThis.fetch = original;
  });
}
const wikipedia = (page: object) => () => Promise.resolve(Response.json({ query: { pages: [page] } }));
const ARTICLE = {
  title: 'Zamek w Pieskowej Skale',
  extract: 'Zamek w Pieskowej Skale to zamek w Dolinie Prądnika. Jest częścią Szlaku Orlich Gniazd.',
  pageimage: 'Pieskowa Skala.jpg',
  thumbnail: { source: 'https://upload.wikimedia.org/pieskowa.jpg', width: 960, height: 640 },
  coordinates: [{ lat: 50.2441, lon: 19.7797 }],
  pageprops: { wikibase_item: 'Q1234567' },
};

test('sales result: revenue minus cost equals profit, only paid orders count', () => {
  const { admin, orders, auth } = setup();
  const user = auth.login({ email: 'demo@krakow.pl', password: 'demo1234' }).user;
  orders.create(user.id, order([dragonDen, policy]));
  orders.create(user.id, order([dragonDen], '000000'));
  const cancelled = orders.create(user.id, order([dragonDen]));
  orders.cancel(user.id, cancelled.id);

  const summary = admin.summary();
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

  const list = admin.orders();
  assert.deepEqual(list.map((o) => o.status), ['cancelled', 'failed', 'paid']);
  assert.equal(list[2].userName, 'Konto demo');
  assert.equal(list[2].cost, 3000);
  assert.equal(list[2].profit, 600);
  assert.equal(list[1].profit, 0);
});

test('importing the same title twice creates one draft attraction, then updates it', async (t) => {
  const { admin, attractions } = setup();
  stubFetch(t, wikipedia(ARTICLE));
  const before = attractions.everything().length;

  const first = await admin.importWikipedia('Zamek w Pieskowej Skale');
  assert.equal(first.result, 'created');
  assert.equal(first.attraction.slug, 'zamek-w-pieskowej-skale');
  assert.equal(first.attraction.status, 'draft');
  assert.equal(first.attraction.category, 'zabytki');
  assert.equal(first.attraction.short, 'Zamek w Pieskowej Skale to zamek w Dolinie Prądnika.');
  assert.equal(first.attraction.accessibility.wheelchair, 'unknown');
  assert.equal(first.attraction.photo?.author, 'Wikimedia Commons');
  assert.equal(first.attraction.sources.info.kind, 'wikipedia');

  attractions.update(first.attraction.slug, { status: 'active', category: 'muzea', description: 'Opis poprawiony ręcznie.' });
  stubFetch(t, wikipedia({ ...ARTICLE, coordinates: [{ lat: 50.25, lon: 19.78 }] }));
  const second = await admin.importWikipedia('Zamek w Pieskowej Skale');
  assert.equal(second.result, 'updated');
  assert.equal(second.attraction.lat, 50.25);
  assert.equal(second.attraction.status, 'active');
  assert.equal(second.attraction.category, 'muzea');
  assert.equal(second.attraction.description, 'Opis poprawiony ręcznie.');
  assert.equal(attractions.everything().length, before + 1);
});

test('the short text of an imported article is its first sentence, abbreviations do not end it', async (t) => {
  const { admin } = setup();
  const extract = 'Kościół św. Andrzeja to kościół przy ul. Grodzkiej. Zbudowano go w XI wieku.';
  stubFetch(t, wikipedia({ ...ARTICLE, title: 'Kościół św. Andrzeja w Krakowie', extract }));
  const { attraction } = await admin.importWikipedia('Kościół św. Andrzeja w Krakowie');
  assert.equal(attraction.short, 'Kościół św. Andrzeja to kościół przy ul. Grodzkiej.');
});

test('import errors: missing article 404, no coordinates 400, network failure 502', async (t) => {
  const { admin } = setup();
  stubFetch(t, wikipedia({ title: 'Nie ma', missing: true }));
  await assert.rejects(admin.importWikipedia('Nie ma'), NotFoundException);
  stubFetch(t, wikipedia({ ...ARTICLE, coordinates: undefined }));
  await assert.rejects(admin.importWikipedia('Bez mapy'), BadRequestException);
  stubFetch(t, () => Promise.reject(new Error('offline')));
  await assert.rejects(admin.importWikipedia('Cokolwiek'), BadGatewayException);
});

test('reset restores seed data, logs everyone out and keeps the seed accounts', () => {
  const { admin, auth, orders, db } = setup();
  const { token, user } = auth.login({ email: 'demo@krakow.pl', password: 'demo1234' });
  orders.create(user.id, order([dragonDen]));
  admin.reset();
  assert.equal(db.data.orders.length, 0);
  assert.equal(auth.userForToken(token), null);
  assert.equal(auth.login({ email: 'demo@krakow.pl', password: 'demo1234' }).user.name, 'Konto demo');
});
