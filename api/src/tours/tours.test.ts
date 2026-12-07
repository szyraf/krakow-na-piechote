import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NotFoundException } from '@nestjs/common';
import { testApp } from '../testing';

const setup = () => testApp();

test('every stop of every tour exists', () => {
  const { db, tours } = setup();
  const list = tours.list.execute();
  assert.equal(list.length, db.data.tours.length);
  for (const tour of list) {
    const stored = db.data.tours.find((t) => t.slug === tour.slug)!;
    assert.deepEqual(tour.stops.map((a) => a.slug), stored.stops);
  }
});

test('"Kraków bez barier" has only stops with confirmed wheelchair access', () => {
  const { stops } = setup().tours.get.execute('krakow-bez-barier');
  assert.equal(stops.length, 6);
  assert.ok(stops.every((a) => a.accessibility.wheelchair === 'yes'));
});

test('totals add up', () => {
  const tour = setup().tours.get.execute('droga-krolewska');
  assert.equal(tour.stops.length, 8);
  assert.equal(tour.visitMin, tour.stops.reduce((sum, a) => sum + a.durationMin, 0));
  assert.equal(tour.totalMin, tour.visitMin + tour.walkMin);
  assert.equal(tour.paidStops, tour.stops.filter((a) => a.paid).length);
  assert.ok(tour.walkKm > 0 && tour.walkMin >= 5 * 7);
  assert.equal(tour.walkKm, Math.round(tour.walkKm * 10) / 10);
});

test('inactive stops are left out and a tour with fewer than two stops disappears', () => {
  const { attractions, tours } = setup();
  attractions.update.execute('kladka-bernatka', { status: 'closed' });
  assert.deepEqual(tours.get.execute('widoki-nad-wisla').stops.map((a) => a.slug), ['bulwary-wislane', 'kopiec-krakusa']);
  attractions.update.execute('kopiec-krakusa', { status: 'archived' });
  assert.throws(() => tours.get.execute('widoki-nad-wisla'), NotFoundException);
  assert.equal(tours.list.execute().some((t) => t.slug === 'widoki-nad-wisla'), false);
  assert.throws(() => tours.get.execute('nie-ma-takiej'), NotFoundException);
});
