import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { AttractionsService } from '../attractions/attractions.service';
import type { PlanRequest } from '../contract';
import { testDb } from '../database/testing';
import { PlannerService } from '../planner/planner.service';
import { TripsService } from './trips.service';

const request: PlanRequest = {
  startDate: '2026-11-24',
  days: 1,
  adults: 2,
  childrenAges: [],
  interests: [],
  pace: 'normal',
  budget: 'medium',
  needs: { wheelchair: false, stroller: false },
  rain: false,
  startTime: '10:00',
  mustSee: [],
  avoid: [],
};
const days = [['barbakan', 'rynek-glowny', 'smocza-jama']];

function setup() {
  const db = testDb();
  const attractions = new AttractionsService(db);
  return { db, attractions, trips: new TripsService(db, new PlannerService(attractions), attractions) };
}

test("someone else's trip gives 404 on read, update and delete", () => {
  const { trips } = setup();
  const trip = trips.create('ala', { title: 'Weekend', request, days });
  assert.equal(trips.get('ala', trip.id).title, 'Weekend');
  assert.throws(() => trips.get('ola', trip.id), NotFoundException);
  assert.throws(() => trips.update('ola', trip.id, { title: 'Moje', request, days }), NotFoundException);
  assert.throws(() => trips.remove('ola', trip.id), NotFoundException);
  assert.deepEqual(trips.list('ola'), []);
  assert.equal(trips.list('ala').length, 1);
});

test('the share link returns the plan without anything about the owner', () => {
  const { trips } = setup();
  const trip = trips.create('ala', { title: '', request, days });
  const shared = trips.shared(trip.shareId);
  assert.deepEqual(shared.plan.days[0].stops, days[0]);
  assert.equal(shared.title, 'Kraków, 2026-11-24');
  assert.ok(!('userId' in shared) && !('userId' in trip));
  assert.match(trip.shareId, /^[A-Za-z0-9_-]{12}$/);
  assert.throws(() => trips.shared('nie-ma-takiego'), NotFoundException);
});

test('an archived attraction stays in a saved trip and is listed in archivedStops', () => {
  const { attractions, trips } = setup();
  const trip = trips.create('ala', { request, days });
  assert.deepEqual(trip.archivedStops, []);
  attractions.update('barbakan', { status: 'archived', name: 'Zmieniona nazwa' });
  const later = trips.get('ala', trip.id);
  assert.deepEqual(later.plan, trip.plan);
  assert.deepEqual(later.archivedStops, ['barbakan']);
});

test('update recomputes the plan and keeps the id and the share link, newest trips come first', () => {
  const { trips } = setup();
  const first = trips.create('ala', { title: 'Pierwszy', request, days });
  const second = trips.create('ala', { title: 'Drugi', request, days });
  const updated = trips.update('ala', first.id, { title: '  Po zmianie  ', request, days: [['smocza-jama']] });
  assert.equal(updated.id, first.id);
  assert.equal(updated.shareId, first.shareId);
  assert.equal(updated.title, 'Po zmianie');
  assert.deepEqual(updated.plan.days[0].stops, ['smocza-jama']);
  assert.deepEqual(trips.list('ala').map((t) => t.id), [second.id, first.id]);
  trips.remove('ala', first.id);
  assert.deepEqual(trips.list('ala').map((t) => t.id), [second.id]);
});

test('the fifty-first trip is refused with 409', () => {
  const { trips } = setup();
  for (let i = 0; i < 50; i++) trips.create('ala', { request, days });
  assert.throws(() => trips.create('ala', { request, days }), ConflictException);
  assert.equal(trips.create('ola', { request, days }).archivedStops.length, 0);
});
