import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PlanRequest } from '../planner/planner.contract';
import { testApp } from '../testing';
import { parseIntent } from './intent';
import { FindAttractionQuery } from '../attractions/handlers/find-attraction.handler';
import { GeneratePlanQuery } from '../planner/handlers/generate-plan.handler';
import { ListActiveAttractionsQuery } from '../attractions/handlers/list-active-attractions.handler';
import { ProposeChangesQuery } from './handlers/propose-changes.handler';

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
  startTime: '09:00',
  mustSee: [],
  avoid: [],
};

function setup(base: PlanRequest = request) {
  const app = testApp();
  const days = app.send(new GeneratePlanQuery(base)).days.map((day) => day.stops);
  return { db: app.db, send: app.send, days };
}

/** Texts and the request after applying every understood change. */
function intent(message: string, currentStops: string[] = []) {
  const changes = parseIntent(message, testApp().send(new ListActiveAttractionsQuery()), currentStops);
  const result = structuredClone(request);
  for (const change of changes) change.apply(result);
  return { texts: changes.map((change) => change.text), result };
}

test('"Jutro ma padać" turns the rain mode on and proposes only indoor places', () => {
  const { days, send } = setup();
  assert.ok(days.flat().some((slug) => !send(new FindAttractionQuery(slug))?.indoor));
  const proposal = send(new ProposeChangesQuery(request, days, 'Jutro ma padać'));
  assert.equal(proposal.understood, true);
  assert.equal(proposal.reply, 'Proponuję takie zmiany. Zatwierdź je albo odrzuć.');
  assert.equal(proposal.request?.rain, true);
  const stops = proposal.plan?.days.flatMap((day) => day.stops) ?? [];
  assert.ok(stops.length > 0);
  assert.ok(stops.every((slug) => send(new FindAttractionQuery(slug))?.indoor));
  assert.equal(proposal.changes[0], 'Tryb na deszcz: wybieram miejsca pod dachem');
  assert.ok(proposal.changes.some((line) => line.startsWith('Usunięto: ')));
});

test('"Bez muzeów" removes museums', () => {
  const { days, send } = setup({ ...request, interests: ['muzea'] });
  assert.ok(days.flat().some((slug) => send(new FindAttractionQuery(slug))?.category === 'muzea'));
  const proposal = send(new ProposeChangesQuery({ ...request, interests: ['muzea'] }, days, 'Bez muzeów'));
  assert.deepEqual(proposal.request?.interests, []);
  const stops = proposal.plan?.days.flatMap((day) => day.stops) ?? [];
  assert.ok(stops.length > 0);
  assert.ok(stops.every((slug) => send(new FindAttractionQuery(slug))?.category !== 'muzea'));
  assert.equal(proposal.changes[0], 'Bez: Muzea');
});

test('"asdf" is not understood and proposes nothing', () => {
  const { days, send } = setup();
  assert.deepEqual(send(new ProposeChangesQuery(request, days, 'asdf')), {
    understood: false,
    reply:
      'Nie rozumiem tego polecenia. Spróbuj na przykład: Będzie padać. Mniej chodzenia. Taniej. Bez muzeów. Dodaj Smoczą Jamę.',
    changes: [],
    request: null,
    plan: null,
  });
});

test('a proposal changes neither the request nor the stored data', () => {
  const { db, days, send } = setup();
  const before = JSON.stringify([request, days, db.data]);
  send(new ProposeChangesQuery(request, days, 'Będzie padać, taniej i bez Wawelu'));
  assert.equal(JSON.stringify([request, days, db.data]), before);
});

test('a plan that already meets the wish gets no changes', () => {
  const relaxed: PlanRequest = { ...request, pace: 'relaxed' };
  const { days, send } = setup(relaxed);
  const proposal = send(new ProposeChangesQuery(relaxed, days, 'Wolniej proszę'));
  assert.equal(proposal.understood, true);
  assert.equal(proposal.reply, 'Plan już to spełnia, nic nie trzeba zmieniać.');
  assert.deepEqual(proposal.changes, []);
});

test('places are recognised in their inflected forms, a complex means all of its parts', () => {
  const { days, send } = setup();
  const added = send(new ProposeChangesQuery({ ...request, avoid: ['smocza-jama'] }, days, 'Dodaj Smoczą Jamę'));
  assert.equal(added.changes[0], 'Dodaję: Smocza Jama');
  assert.ok(added.request?.mustSee.includes('smocza-jama'));
  assert.ok(!added.request?.avoid.includes('smocza-jama'));
  assert.ok(added.plan?.days[0].stops.includes('smocza-jama'));

  const removed = send(new ProposeChangesQuery(request, days, 'Usuń Wawel z planu'));
  assert.equal(removed.changes[0], 'Usuwam: Wzgórze Wawelskie');
  const stops = removed.plan?.days.flatMap((day) => day.stops) ?? [];
  assert.ok(stops.every((slug) => send(new FindAttractionQuery(slug))?.parentSlug !== 'wawel'));
});

test('one message can hit several rules', () => {
  const { texts, result } = intent('Taniej, wolniej i najwyżej 5 godzin dziennie, jedziemy z wózkiem dziecięcym');
  assert.deepEqual(texts, [
    'Spokojniejsze tempo',
    'Wybieram tańsze i bezpłatne miejsca',
    'Dzień skrócony do 5 godzin',
    'Pomijam miejsca niedostępne z wózkiem dziecięcym',
  ]);
  assert.equal(result.pace, 'relaxed');
  assert.equal(result.budget, 'low');
  assert.equal(result.maxHoursPerDay, 5);
  assert.deepEqual(result.needs, { wheelchair: false, stroller: true });
});

test('wheelchair and pushchair are told apart, hours are kept within 2-12', () => {
  assert.deepEqual(intent('Babcia jest na wózku').result.needs, { wheelchair: true, stroller: false });
  assert.deepEqual(intent('Jedziemy z wózkiem inwalidzkim').result.needs, { wheelchair: true, stroller: false });
  assert.deepEqual(intent('Mamy spacerówkę').result.needs, { wheelchair: false, stroller: true });
  assert.equal(intent('Zwiedzamy 20 godzin').result.maxHoursPerDay, 12);
  assert.equal(intent('Szybciej!').result.pace, 'intense');
});

test('category and children rules', () => {
  assert.deepEqual(intent('Chcemy więcej parków').result.interests, ['parki-i-widoki']);
  assert.deepEqual(intent('Chcemy więcej parków').texts, ['Więcej: Parki i punkty widokowe']);
  const noChurches = intent('Nie chcę kościołów', ['bazylika-mariacka', 'barbakan']);
  assert.deepEqual(noChurches.texts, ['Bez: Kościoły i synagogi']);
  assert.deepEqual(noChurches.result.avoid, ['bazylika-mariacka']);
  assert.ok(!noChurches.result.interests.includes('koscioly') && noChurches.result.interests.length === 4);
  const kids = intent('Coś dla dzieci', ['bazylika-mariacka', 'barbakan']);
  assert.deepEqual(kids.texts, ['Zamieniam miejsca nieciekawe dla dzieci']);
  assert.deepEqual(kids.result.avoid, ['bazylika-mariacka']);
  assert.deepEqual(intent('bezpłatne muzea').texts, ['Wybieram tańsze i bezpłatne miejsca']);
});
