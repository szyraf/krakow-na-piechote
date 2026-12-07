import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BadGatewayException, BadRequestException, NotFoundException } from '@nestjs/common';
import { testApp } from '../testing';
import { GetAttractionDetailQuery } from './handlers/get-attraction-detail.handler';
import { ImportFromWikipediaCommand } from './handlers/import-from-wikipedia.handler';
import { ListAllAttractionsQuery } from './handlers/list-all-attractions.handler';
import { ListAttractionsQuery } from './handlers/list-attractions.handler';
import { ListCategoriesQuery } from './handlers/list-categories.handler';
import { UpdateAttractionCommand } from './handlers/update-attraction.handler';

const setup = () => testApp();

test('search ignores letter case and Polish diacritics', () => {
  const slugs = setup().send(new ListAttractionsQuery({ q: 'KOSCIOL' })).map((a) => a.slug);
  assert.ok(slugs.includes('kosciol-piotra-i-pawla'));
  // A search looks inside complexes: Smocza Jama is a part of Wawel and is still found.
  assert.deepEqual(setup().send(new ListAttractionsQuery({ q: 'smocza' })).map((a) => a.slug), ['smocza-jama']);
});

test('seed data is consistent: paid places sell tickets, free ones do not, every place has a photo and a unique slug', () => {
  const { attractions, offers, tours } = testApp().db.data;
  const slugs = attractions.map((a) => a.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  const selling = new Set(offers.map((o) => o.attractionSlug));
  for (const a of attractions) {
    assert.ok(a.photo, `no photo: ${a.slug}`);
    // A complex sells nothing itself: tickets belong to its parts.
    const isComplex = attractions.some((part) => part.parentSlug === a.slug);
    if (!isComplex) assert.equal(selling.has(a.slug), a.paid, `paid flag and offers disagree: ${a.slug}`);
  }
  for (const tour of tours) for (const stop of tour.stops) assert.ok(slugs.includes(stop), `${tour.slug}: unknown stop ${stop}`);
});

test('the catalogue lists only active top-level attractions', () => {
  const { send } = setup();
  const before = send(new ListAttractionsQuery()).length;
  send(new UpdateAttractionCommand('barbakan', { status: 'archived' }));
  const list = send(new ListAttractionsQuery());
  assert.equal(list.length, before - 1);
  assert.ok(list.every((a) => !a.parentSlug && a.status === 'active'));
  assert.equal(send(new ListCategoriesQuery()).reduce((sum, c) => sum + c.count, 0), before - 1);
});

test('Wawel is a complex with five parts visited separately', () => {
  const wawel = setup().send(new GetAttractionDetailQuery('wawel'));
  assert.equal(wawel.parts.length, 5);
  assert.ok(wawel.parts.some((p) => p.slug === 'smocza-jama'));
  assert.deepEqual(setup().send(new GetAttractionDetailQuery('smocza-jama')).parent, { slug: 'wawel', name: wawel.name });
});

test('nearby places exclude the attraction, its complex and its parts, nearest first', () => {
  const { send } = setup();
  for (const slug of ['wawel', 'smocza-jama']) {
    const { nearby } = send(new GetAttractionDetailQuery(slug));
    assert.equal(nearby.length, 3);
    assert.ok(nearby.every((n) => n.slug !== 'wawel' && !n.parentSlug));
    assert.deepEqual(nearby.map((n) => n.distanceKm), [...nearby.map((n) => n.distanceKm)].sort((a, b) => a - b));
  }
});

test('the wheelchair filter never lets "unknown" through', () => {
  const list = setup().send(new ListAttractionsQuery({ wheelchair: 'true' }));
  assert.ok(list.length > 0);
  assert.ok(list.every((a) => a.accessibility.wheelchair === 'yes'));
});

test('free filter and category filter', () => {
  const { send } = setup();
  assert.ok(send(new ListAttractionsQuery({ free: 'true' })).every((a) => !a.paid));
  assert.ok(send(new ListAttractionsQuery({ category: 'muzea' })).every((a) => a.category === 'muzea'));
});

test('unknown and draft attractions give 404', () => {
  const { send } = setup();
  assert.throws(() => send(new GetAttractionDetailQuery('nie-ma-takiej')), NotFoundException);
  send(new UpdateAttractionCommand('mocak', { status: 'draft' }));
  assert.throws(() => send(new GetAttractionDetailQuery('mocak')), NotFoundException);
});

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

test('importing the same title twice creates one draft attraction, then updates it', async (t) => {
  const { send } = setup();
  stubFetch(t, wikipedia(ARTICLE));
  const before = send(new ListAllAttractionsQuery()).length;

  const first = await send(new ImportFromWikipediaCommand('Zamek w Pieskowej Skale'));
  assert.equal(first.result, 'created');
  assert.equal(first.attraction.slug, 'zamek-w-pieskowej-skale');
  assert.equal(first.attraction.status, 'draft');
  assert.equal(first.attraction.category, 'zabytki');
  assert.equal(first.attraction.short, 'Zamek w Pieskowej Skale to zamek w Dolinie Prądnika.');
  assert.equal(first.attraction.accessibility.wheelchair, 'unknown');
  assert.equal(first.attraction.photo?.author, 'Wikimedia Commons');
  assert.equal(first.attraction.sources.info.kind, 'wikipedia');

  send(new UpdateAttractionCommand(first.attraction.slug, { status: 'active', category: 'muzea', description: 'Opis poprawiony ręcznie.' }));
  stubFetch(t, wikipedia({ ...ARTICLE, coordinates: [{ lat: 50.25, lon: 19.78 }] }));
  const second = await send(new ImportFromWikipediaCommand('Zamek w Pieskowej Skale'));
  assert.equal(second.result, 'updated');
  assert.equal(second.attraction.lat, 50.25);
  assert.equal(second.attraction.status, 'active');
  assert.equal(second.attraction.category, 'muzea');
  assert.equal(second.attraction.description, 'Opis poprawiony ręcznie.');
  assert.equal(send(new ListAllAttractionsQuery()).length, before + 1);
});

test('the short text of an imported article is its first sentence, abbreviations do not end it', async (t) => {
  const { send } = setup();
  const extract = 'Kościół św. Andrzeja to kościół przy ul. Grodzkiej. Zbudowano go w XI wieku.';
  stubFetch(t, wikipedia({ ...ARTICLE, title: 'Kościół św. Andrzeja w Krakowie', extract }));
  const { attraction } = await send(new ImportFromWikipediaCommand('Kościół św. Andrzeja w Krakowie'));
  assert.equal(attraction.short, 'Kościół św. Andrzeja to kościół przy ul. Grodzkiej.');
});

test('import errors: missing article 404, no coordinates 400, network failure 502', async (t) => {
  const { send } = setup();
  stubFetch(t, wikipedia({ title: 'Nie ma', missing: true }));
  await assert.rejects(send(new ImportFromWikipediaCommand('Nie ma')), NotFoundException);
  stubFetch(t, wikipedia({ ...ARTICLE, coordinates: undefined }));
  await assert.rejects(send(new ImportFromWikipediaCommand('Bez mapy')), BadRequestException);
  stubFetch(t, () => Promise.reject(new Error('offline')));
  await assert.rejects(send(new ImportFromWikipediaCommand('Cokolwiek')), BadGatewayException);
});
