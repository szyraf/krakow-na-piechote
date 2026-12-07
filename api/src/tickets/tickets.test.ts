import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, applyMarkup, today, weekdayOf } from '../common';
import type { IsoDate, Weekday } from '../shared.contract';
import { testApp } from '../testing';
import { GetTicketsForDateQuery } from './handlers/get-tickets-for-date.handler';
import { ListAdminOffersQuery } from './handlers/list-admin-offers.handler';
import { ListLowestPricesQuery } from './handlers/list-lowest-prices.handler';
import { QuoteCartQuery } from './handlers/quote-cart.handler';
import { PriceOfferQuery } from './handlers/price-offer.handler';
import { SetMarkupCommand } from './handlers/set-markup.handler';
import { SuggestTicketsQuery } from './handlers/suggest-tickets.handler';
import { UpdateAttractionCommand } from '../attractions/handlers/update-attraction.handler';
import { UpdateOfferCommand } from './handlers/update-offer.handler';

function setup() {
  const app = testApp();
  app.db.data.settings.markupPercent = 20;
  return app;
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
  const { send } = setup();
  const price = () => send(new PriceOfferQuery('smocza-jama-normalny'))?.price;
  assert.equal(price(), 1200);
  send(new UpdateOfferCommand('smocza-jama-normalny', { sourcePrice: 5000 }));
  assert.equal(price(), 6000);
});

test('an offer markup overrides the global one', () => {
  const { db, send } = setup();
  const price = (offerId: string) => send(new PriceOfferQuery(offerId))?.price;
  db.data.offers.find((o) => o.id === 'smocza-jama-normalny')!.markupPercent = 50;
  assert.equal(price('smocza-jama-normalny'), 1500);
  assert.equal(send(new SetMarkupCommand(100)).markupPercent, 100);
  assert.equal(price('smocza-jama-normalny'), 1500);
  assert.equal(price('smocza-jama-ulgowy'), 1600);
});

test('a free day returns freeEntry and no offers', () => {
  const { send } = setup();
  const free = send(new GetTicketsForDateQuery('muzeum-narodowe', TUESDAY));
  assert.deepEqual(free, {
    offers: [],
    freeEntry: true,
    closed: false,
    note: 'W tym dniu wstęp jest bezpłatny. Bilet nie jest potrzebny.',
  });
  assert.equal(send(new GetTicketsForDateQuery('muzeum-narodowe', WEDNESDAY)).offers.length, 2);
  assert.equal(send(new GetTicketsForDateQuery('muzeum-narodowe')).offers.length, 2);
});

test('a closed day and an inactive attraction return no offers with a note', () => {
  const { send } = setup();
  const closed = send(new GetTicketsForDateQuery('muzeum-narodowe', MONDAY));
  assert.equal(closed.closed, true);
  assert.equal(closed.note, 'W tym dniu nieczynne.');
  assert.deepEqual(closed.offers, []);
  send(new UpdateAttractionCommand('smocza-jama', { status: 'closed' }));
  assert.deepEqual(send(new GetTicketsForDateQuery('smocza-jama', WEDNESDAY)), {
    offers: [],
    freeEntry: false,
    closed: false,
    note: 'Atrakcja nie jest obecnie w ofercie.',
  });
  assert.equal('smocza-jama' in send(new ListLowestPricesQuery()), false);
});

test('customers never see the source price', () => {
  const { send } = setup();
  const [offer] = send(new GetTicketsForDateQuery('smocza-jama')).offers;
  assert.equal(offer.price, 1200);
  assert.equal('sourcePrice' in offer, false);
  assert.equal('markupPercent' in offer, false);
  assert.equal(send(new ListLowestPricesQuery())['smocza-jama'], 960);
  assert.equal(send(new ListAdminOffersQuery()).find((o) => o.id === offer.id)?.sourcePrice, 1000);
});

test('2 adults with children aged 5, 8 and 12 get one family ticket, the five-year-old enters free', () => {
  const { send } = setup();
  const suggestion = send(new SuggestTicketsQuery({ adults: 2, childrenAges: [5, 8, 12] }, [{ slug: 'smocza-jama', date: WEDNESDAY }]));
  assert.deepEqual(
    suggestion.lines.map((l) => [l.offerId, l.qty]),
    [['smocza-jama-rodzinny', 1]],
  );
  assert.equal(suggestion.total, 3600);
  assert.deepEqual(suggestion.notes, ['Smocza Jama: bilet rodzinny jest tańszy o 7,20 zł']);
});

test('suggestion charges extra people separately, skips free days and makes children pay full price without a reduced offer', () => {
  const { send } = setup();
  const big = send(new SuggestTicketsQuery({ adults: 3, childrenAges: [3, 9, 10, 16] }, [
    { slug: 'smocza-jama', date: WEDNESDAY },
    { slug: 'muzeum-narodowe', date: TUESDAY },
    { slug: 'planty', date: WEDNESDAY },
  ]));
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

  send(new UpdateOfferCommand('barbakan-ulgowy', { active: false }));
  const noReduced = send(new SuggestTicketsQuery({ adults: 1, childrenAges: [10] }, [{ slug: 'barbakan', date: WEDNESDAY }]));
  assert.deepEqual(
    noReduced.lines.map((l) => [l.offerId, l.qty]),
    [['barbakan-normalny', 2]],
  );
});

test('quote marks lines that can no longer be bought', () => {
  const { send } = setup();
  send(new UpdateOfferCommand('barbakan-normalny', { active: false }));
  send(new UpdateAttractionCommand('mocak', { status: 'archived' }));
  const quoted = send(new QuoteCartQuery([
    { offerId: 'smocza-jama-normalny', visitDate: WEDNESDAY },
    { offerId: 'nie-ma-takiej', visitDate: WEDNESDAY },
    { offerId: 'barbakan-normalny', visitDate: WEDNESDAY },
    { offerId: 'mocak-normalny', visitDate: WEDNESDAY },
    { offerId: 'muzeum-narodowe-normalny', visitDate: TUESDAY },
    { offerId: 'muzeum-narodowe-normalny', visitDate: MONDAY },
    { offerId: 'smocza-jama-normalny', visitDate: addDays(today(), -1) },
    { offerId: 'smocza-jama-normalny', visitDate: addDays(today(), 366) },
  ]));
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
