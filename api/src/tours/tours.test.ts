import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NotFoundException } from '@nestjs/common';
import { testApp } from '../testing';
import { GetTourQuery } from './handlers/get-tour.handler';
import { ListToursQuery } from './handlers/list-tours.handler';
import { UpdateAttractionCommand } from '../attractions/handlers/update-attraction.handler';

const setup = () => testApp();

test('every stop of every tour exists', () => {
  const { db, send } = setup();
  const list = send(new ListToursQuery());
  assert.equal(list.length, db.data.tours.length);
  for (const tour of list) {
    const stored = db.data.tours.find((t) => t.slug === tour.slug)!;
    assert.deepEqual(tour.stops.map((a) => a.slug), stored.stops);
  }
});

test('"Kraków bez barier" has only stops with confirmed wheelchair access', () => {
  const { stops } = setup().send(new GetTourQuery('krakow-bez-barier'));
  assert.equal(stops.length, 6);
  assert.ok(stops.every((a) => a.accessibility.wheelchair === 'yes'));
});

test('totals add up', () => {
  const tour = setup().send(new GetTourQuery('droga-krolewska'));
  assert.equal(tour.stops.length, 8);
  assert.equal(tour.visitMin, tour.stops.reduce((sum, a) => sum + a.durationMin, 0));
  assert.equal(tour.totalMin, tour.visitMin + tour.walkMin);
  assert.equal(tour.paidStops, tour.stops.filter((a) => a.paid).length);
  assert.ok(tour.walkKm > 0 && tour.walkMin >= 5 * 7);
  assert.equal(tour.walkKm, Math.round(tour.walkKm * 10) / 10);
});

test('inactive stops are left out and a tour with fewer than two stops disappears', () => {
  const { send } = setup();
  send(new UpdateAttractionCommand('kladka-bernatka', { status: 'closed' }));
  assert.deepEqual(send(new GetTourQuery('widoki-nad-wisla')).stops.map((a) => a.slug), ['bulwary-wislane', 'kopiec-krakusa']);
  send(new UpdateAttractionCommand('kopiec-krakusa', { status: 'archived' }));
  assert.throws(() => send(new GetTourQuery('widoki-nad-wisla')), NotFoundException);
  assert.equal(send(new ListToursQuery()).some((t) => t.slug === 'widoki-nad-wisla'), false);
  assert.throws(() => send(new GetTourQuery('nie-ma-takiej')), NotFoundException);
});
