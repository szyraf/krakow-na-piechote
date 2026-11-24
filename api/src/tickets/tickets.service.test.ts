import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AttractionsService } from '../attractions/attractions.service';
import { addDays, applyMarkup, today, weekdayOf } from '../common';
import type { IsoDate, Weekday } from '../contract';
import { testDb } from '../database/testing';
import { TicketsService } from './tickets.service';

function setup() {
  const db = testDb();
  db.data.settings.markupPercent = 20;
  const attractions = new AttractionsService(db);
  return { db, attractions, tickets: new TicketsService(db, attractions) };
}

/** The first date after today that falls on the given weekday. */
function next(weekday: Weekday): IsoDate {
  let date = addDays(today(), 1);
  while (weekdayOf(date) !== weekday) date = addDays(date, 1);
  return date;
}
const TUESDAY = next(2);
const WEDNESDAY = next(3);
const MONDAY = next(1);

test('50 zł with a 20% markup sells for 60 zł', () => {
  assert.equal(applyMarkup(5000, 20), 6000);
  const { tickets } = setup();
  const offer = tickets.findOffer('smocza-jama-normalny')!;
  assert.equal(tickets.priceOf(offer), 1200);
  tickets.updateOffer(offer.id, { sourcePrice: 5000 });
  assert.equal(tickets.priceOf(offer), 6000);
});

test('an offer markup overrides the global one', () => {
  const { tickets } = setup();
  const offer = tickets.findOffer('smocza-jama-normalny')!;
  offer.markupPercent = 50;
  assert.equal(tickets.priceOf(offer), 1500);
  assert.equal(tickets.setMarkup(100).markupPercent, 100);
  assert.equal(tickets.priceOf(offer), 1500);
  assert.equal(tickets.priceOf(tickets.findOffer('smocza-jama-ulgowy')!), 1600);
});

test('a free day returns freeEntry and no offers', () => {
  const { tickets } = setup();
  const free = tickets.forDate('muzeum-narodowe', TUESDAY);
  assert.deepEqual(free, {
    offers: [],
    freeEntry: true,
    closed: false,
    note: 'W tym dniu wstęp jest bezpłatny. Bilet nie jest potrzebny.',
  });
  assert.equal(tickets.forDate('muzeum-narodowe', WEDNESDAY).offers.length, 2);
  assert.equal(tickets.forDate('muzeum-narodowe').offers.length, 2);
});

test('a closed day and an inactive attraction return no offers with a note', () => {
  const { tickets, attractions } = setup();
  const closed = tickets.forDate('muzeum-narodowe', MONDAY);
  assert.equal(closed.closed, true);
  assert.equal(closed.note, 'W tym dniu nieczynne.');
  assert.deepEqual(closed.offers, []);
  attractions.update('smocza-jama', { status: 'closed' });
  assert.deepEqual(tickets.forDate('smocza-jama', WEDNESDAY), {
    offers: [],
    freeEntry: false,
    closed: false,
    note: 'Atrakcja nie jest obecnie w ofercie.',
  });
  assert.equal('smocza-jama' in tickets.prices(), false);
});

test('customers never see the source price', () => {
  const { tickets } = setup();
  const [offer] = tickets.forDate('smocza-jama').offers;
  assert.equal(offer.price, 1200);
  assert.equal('sourcePrice' in offer, false);
  assert.equal('markupPercent' in offer, false);
  assert.equal(tickets.prices()['smocza-jama'], 960);
  assert.equal(tickets.adminOffers().find((o) => o.id === offer.id)?.sourcePrice, 1000);
});

test('2 adults with children aged 5, 8 and 12 get one family ticket, the five-year-old enters free', () => {
  const { tickets } = setup();
  const suggestion = tickets.suggest({ adults: 2, childrenAges: [5, 8, 12] }, [{ slug: 'smocza-jama', date: WEDNESDAY }]);
  assert.deepEqual(
    suggestion.lines.map((l) => [l.offerId, l.qty]),
    [['smocza-jama-rodzinny', 1]],
  );
  assert.equal(suggestion.total, 3600);
  assert.deepEqual(suggestion.notes, ['Smocza Jama: bilet rodzinny jest tańszy o 7,20 zł']);
});

test('suggestion charges extra people separately, skips free days and makes children pay full price without a reduced offer', () => {
  const { tickets } = setup();
  const big = tickets.suggest({ adults: 3, childrenAges: [3, 9, 10, 16] }, [
    { slug: 'smocza-jama', date: WEDNESDAY },
    { slug: 'muzeum-narodowe', date: TUESDAY },
    { slug: 'planty', date: WEDNESDAY },
  ]);
  assert.deepEqual(
    big.lines.map((l) => [l.offerId, l.qty]),
    [
      ['smocza-jama-rodzinny', 1],
      ['smocza-jama-normalny', 1],
      ['smocza-jama-ulgowy', 1],
    ],
  );
  assert.equal(big.total, 3600 + 1200 + 960);
  assert.ok(big.notes.includes('Muzeum Narodowe w Krakowie - Gmach Główny: w tym dniu wstęp bezpłatny'));

  tickets.updateOffer('barbakan-ulgowy', { active: false });
  const noReduced = tickets.suggest({ adults: 1, childrenAges: [10] }, [{ slug: 'barbakan', date: WEDNESDAY }]);
  assert.deepEqual(
    noReduced.lines.map((l) => [l.offerId, l.qty]),
    [['barbakan-normalny', 2]],
  );
});

test('quote marks lines that can no longer be bought', () => {
  const { tickets, attractions } = setup();
  tickets.updateOffer('barbakan-normalny', { active: false });
  attractions.update('mocak', { status: 'archived' });
  const quoted = tickets.quote([
    { offerId: 'smocza-jama-normalny', visitDate: WEDNESDAY },
    { offerId: 'nie-ma-takiej', visitDate: WEDNESDAY },
    { offerId: 'barbakan-normalny', visitDate: WEDNESDAY },
    { offerId: 'mocak-normalny', visitDate: WEDNESDAY },
    { offerId: 'muzeum-narodowe-normalny', visitDate: TUESDAY },
    { offerId: 'muzeum-narodowe-normalny', visitDate: MONDAY },
    { offerId: 'smocza-jama-normalny', visitDate: addDays(today(), -1) },
    { offerId: 'smocza-jama-normalny', visitDate: addDays(today(), 366) },
  ]);
  assert.deepEqual(quoted[0], {
    offerId: 'smocza-jama-normalny',
    visitDate: WEDNESDAY,
    title: 'Smocza Jama: bilet normalny',
    price: 1200,
    ok: true,
    note: null,
  });
  assert.deepEqual(
    quoted.slice(1).map((q) => [q.ok, q.note]),
    [
      [false, 'Oferta nie jest już dostępna.'],
      [false, 'Oferta nie jest już dostępna.'],
      [false, 'Atrakcja nie jest obecnie w ofercie.'],
      [false, 'W tym dniu wstęp jest bezpłatny. Bilet nie jest potrzebny.'],
      [false, 'W tym dniu nieczynne.'],
      [false, 'Datę wizyty wybierz od dziś do 365 dni naprzód.'],
      [false, 'Datę wizyty wybierz od dziś do 365 dni naprzód.'],
    ],
  );
});
