import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PlanRequest } from '../planner/planner.contract';
import { testApp } from '../testing';
import { CreateTripCommand } from './handlers/create-trip.handler';
import { DeleteTripCommand } from './handlers/delete-trip.handler';
import { GetSharedTripQuery } from './handlers/get-shared-trip.handler';
import { GetTripQuery } from './handlers/get-trip.handler';
import { ListTripsQuery } from './handlers/list-trips.handler';
import { UpdateAttractionCommand } from '../attractions/handlers/update-attraction.handler';
import { UpdateTripCommand } from './handlers/update-trip.handler';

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
  const { send } = setup();
  const trip = send(new CreateTripCommand('ala', { title: 'Weekend', request, days }));
  assert.equal(send(new GetTripQuery('ala', trip.id)).title, 'Weekend');
  assert.throws(() => send(new GetTripQuery('ola', trip.id)), NotFoundException);
  assert.throws(() => send(new UpdateTripCommand('ola', trip.id, { title: 'Moje', request, days })), NotFoundException);
  assert.throws(() => send(new DeleteTripCommand('ola', trip.id)), NotFoundException);
  assert.deepEqual(send(new ListTripsQuery('ola')), []);
  assert.equal(send(new ListTripsQuery('ala')).length, 1);
});

test('the share link returns the plan without anything about the owner', () => {
  const { send } = setup();
  const trip = send(new CreateTripCommand('ala', { title: '', request, days }));
  const shared = send(new GetSharedTripQuery(trip.shareId));
  assert.deepEqual(shared.plan.days[0].stops, days[0]);
  assert.equal(shared.title, 'Kraków, 2026-11-24');
  assert.ok(!('userId' in shared) && !('userId' in trip));
  assert.match(trip.shareId, /^[A-Za-z0-9_-]{12}$/);
  assert.throws(() => send(new GetSharedTripQuery('nie-ma-takiego')), NotFoundException);
});

test('an archived attraction stays in a saved trip and is listed in archivedStops', () => {
  const { send } = setup();
  const trip = send(new CreateTripCommand('ala', { request, days }));
  assert.deepEqual(trip.archivedStops, []);
  send(new UpdateAttractionCommand('barbakan', { status: 'archived', name: 'Zmieniona nazwa' }));
  const later = send(new GetTripQuery('ala', trip.id));
  assert.deepEqual(later.plan, trip.plan);
  assert.deepEqual(later.archivedStops, ['barbakan']);
});

test('update recomputes the plan and keeps the id and the share link, newest trips come first', () => {
  const { send } = setup();
  const first = send(new CreateTripCommand('ala', { title: 'Pierwszy', request, days }));
  const second = send(new CreateTripCommand('ala', { title: 'Drugi', request, days }));
  const updated = send(new UpdateTripCommand('ala', first.id, { title: '  Po zmianie  ', request, days: [['smocza-jama']] }));
  assert.equal(updated.id, first.id);
  assert.equal(updated.shareId, first.shareId);
  assert.equal(updated.title, 'Po zmianie');
  assert.deepEqual(updated.plan.days[0].stops, ['smocza-jama']);
  assert.deepEqual(send(new ListTripsQuery('ala')).map((t) => t.id), [second.id, first.id]);
  send(new DeleteTripCommand('ala', first.id));
  assert.deepEqual(send(new ListTripsQuery('ala')).map((t) => t.id), [second.id]);
});

test('the fifty-first trip is refused with 409', () => {
  const { send } = setup();
  for (let i = 0; i < 50; i++) send(new CreateTripCommand('ala', { request, days }));
  assert.throws(() => send(new CreateTripCommand('ala', { request, days })), ConflictException);
  assert.equal(send(new CreateTripCommand('ola', { request, days })).archivedStops.length, 0);
});
