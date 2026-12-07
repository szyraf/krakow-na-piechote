import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PlanRequest } from '../planner/planner.contract';
import { testApp } from '../testing';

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

const setup = () => testApp();

test("someone else's trip gives 404 on read, update and delete", () => {
  const { trips } = setup();
  const trip = trips.create.execute('ala', { title: 'Weekend', request, days });
  assert.equal(trips.get.execute('ala', trip.id).title, 'Weekend');
  assert.throws(() => trips.get.execute('ola', trip.id), NotFoundException);
  assert.throws(() => trips.update.execute('ola', trip.id, { title: 'Moje', request, days }), NotFoundException);
  assert.throws(() => trips.remove.execute('ola', trip.id), NotFoundException);
  assert.deepEqual(trips.list.execute('ola'), []);
  assert.equal(trips.list.execute('ala').length, 1);
});

test('the share link returns the plan without anything about the owner', () => {
  const { trips } = setup();
  const trip = trips.create.execute('ala', { title: '', request, days });
  const shared = trips.shared.execute(trip.shareId);
  assert.deepEqual(shared.plan.days[0].stops, days[0]);
  assert.equal(shared.title, 'Kraków, 2026-11-24');
  assert.ok(!('userId' in shared) && !('userId' in trip));
  assert.match(trip.shareId, /^[A-Za-z0-9_-]{12}$/);
  assert.throws(() => trips.shared.execute('nie-ma-takiego'), NotFoundException);
});

test('an archived attraction stays in a saved trip and is listed in archivedStops', () => {
  const { attractions, trips } = setup();
  const trip = trips.create.execute('ala', { request, days });
  assert.deepEqual(trip.archivedStops, []);
  attractions.update.execute('barbakan', { status: 'archived', name: 'Zmieniona nazwa' });
  const later = trips.get.execute('ala', trip.id);
  assert.deepEqual(later.plan, trip.plan);
  assert.deepEqual(later.archivedStops, ['barbakan']);
});

test('update recomputes the plan and keeps the id and the share link, newest trips come first', () => {
  const { trips } = setup();
  const first = trips.create.execute('ala', { title: 'Pierwszy', request, days });
  const second = trips.create.execute('ala', { title: 'Drugi', request, days });
  const updated = trips.update.execute('ala', first.id, { title: '  Po zmianie  ', request, days: [['smocza-jama']] });
  assert.equal(updated.id, first.id);
  assert.equal(updated.shareId, first.shareId);
  assert.equal(updated.title, 'Po zmianie');
  assert.deepEqual(updated.plan.days[0].stops, ['smocza-jama']);
  assert.deepEqual(trips.list.execute('ala').map((t) => t.id), [second.id, first.id]);
  trips.remove.execute('ala', first.id);
  assert.deepEqual(trips.list.execute('ala').map((t) => t.id), [second.id]);
});

test('the fifty-first trip is refused with 409', () => {
  const { trips } = setup();
  for (let i = 0; i < 50; i++) trips.create.execute('ala', { request, days });
  assert.throws(() => trips.create.execute('ala', { request, days }), ConflictException);
  assert.equal(trips.create.execute('ola', { request, days }).archivedStops.length, 0);
});
