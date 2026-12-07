import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from '../testing';
import type { Plan, PlanRequest } from './planner.contract';
import { FindAlternativesQuery } from './handlers/find-alternatives.handler';
import { FindAttractionQuery } from '../attractions/handlers/find-attraction.handler';
import { GeneratePlanQuery } from './handlers/generate-plan.handler';
import { ReschedulePlanQuery } from './handlers/reschedule-plan.handler';
import { UpdateAttractionCommand } from '../attractions/handlers/update-attraction.handler';

const setup = () => testApp();

// 2026-11-24 is a Tuesday, 2026-11-23 a Monday.
const request = (patch: Partial<PlanRequest> = {}): PlanRequest => ({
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
  ...patch,
});
const stopsOf = (plan: Plan) => plan.days.flatMap((day) => day.stops);
const WAWEL_PARTS = ['katedra-wawelska', 'komnaty-krolewskie', 'skarbiec-i-zbrojownia', 'smocza-jama', 'dziedziniec-arkadowy'];

test('the wheelchair filter keeps only places with confirmed access and says how many it left out', () => {
  const { send } = setup();
  const plan = send(new GeneratePlanQuery(request({ needs: { wheelchair: true, stroller: false }, days: 2 })));
  assert.ok(stopsOf(plan).length > 0);
  for (const slug of stopsOf(plan)) assert.equal(send(new FindAttractionQuery(slug))?.accessibility.wheelchair, 'yes');
  assert.ok(plan.notes.some((note) => /^Pominięto miejsca bez potwierdzonej dostępności dla wózków: \d+\.$/.test(note)));
});

test('a family with a five-year-old gets Smocza Jama and never Fabryka Schindlera', () => {
  const { send } = setup();
  const stops = stopsOf(send(new GeneratePlanQuery(request({ childrenAges: [5] }))));
  assert.ok(stops.includes('smocza-jama'));
  assert.ok(!stops.includes('fabryka-schindlera'));

  const forced = send(new GeneratePlanQuery(request({ childrenAges: [5], mustSee: ['fabryka-schindlera'] })));
  assert.ok(!stopsOf(forced).includes('fabryka-schindlera'));
  assert.equal(forced.skipped.find((s) => s.slug === 'fabryka-schindlera')?.reason, 'nieodpowiednie dla wieku dzieci');
});

test('the plan has as many days as requested, each on its own date', () => {
  const plan = setup().send(new GeneratePlanQuery(request({ days: 3 })));
  assert.deepEqual(plan.days.map((day) => day.date), ['2026-11-24', '2026-11-25', '2026-11-26']);
  assert.ok(plan.days.every((day) => day.stops.length > 0));
});

test('every day has one lunch break after the first visit ending at noon or later', () => {
  const plan = setup().send(new GeneratePlanQuery(request({ days: 2 })));
  for (const day of plan.days) {
    const breaks = day.items.filter((item) => item.kind === 'break');
    assert.equal(breaks.length, 1);
    assert.equal(breaks[0].label, 'Przerwa na obiad');
    const before = day.items[day.items.indexOf(breaks[0]) - 1];
    assert.ok(before.kind === 'visit' && before.end >= '12:00' && before.end === breaks[0].start);
  }
});

test('a museum closed on Mondays never lands on a Monday', () => {
  const { send } = setup();
  const monday = send(new GeneratePlanQuery(request({ startDate: '2026-11-23', interests: ['muzea'] })));
  assert.ok(stopsOf(monday).length > 0);
  assert.ok(stopsOf(monday).every((slug) => send(new FindAttractionQuery(slug))?.hours?.[1] !== undefined || send(new FindAttractionQuery(slug))?.hours === null));

  // Two days from Monday: the must-see museum moves to Tuesday.
  const twoDays = send(new GeneratePlanQuery(request({ startDate: '2026-11-23', days: 2, mustSee: ['podziemia-rynku'] })));
  assert.ok(!twoDays.days[0].stops.includes('podziemia-rynku'));
  assert.ok(twoDays.days[1].stops.includes('podziemia-rynku'));

  const onlyMonday = send(new GeneratePlanQuery(request({ startDate: '2026-11-23', mustSee: ['podziemia-rynku'] })));
  assert.equal(onlyMonday.skipped.find((s) => s.slug === 'podziemia-rynku')?.reason, 'w wybranych dniach nieczynne');
});

test('must-see places are in the plan', () => {
  const stops = stopsOf(setup().send(new GeneratePlanQuery(request({ mustSee: ['kopiec-krakusa', 'mocak'] }))));
  assert.ok(stops.includes('kopiec-krakusa'));
  assert.ok(stops.includes('mocak'));
});

test('a complex on the must-see list stands for its parts', () => {
  const stops = stopsOf(setup().send(new GeneratePlanQuery(request({ mustSee: ['wawel'], interests: ['parki-i-widoki'] }))));
  assert.ok(!stops.includes('wawel'));
  assert.ok(WAWEL_PARTS.every((slug) => stops.includes(slug)));

  const avoided = stopsOf(setup().send(new GeneratePlanQuery(request({ avoid: ['wawel'] }))));
  assert.ok(WAWEL_PARTS.every((slug) => !avoided.includes(slug)));
});

test('a pushchair removes Smocza Jama', () => {
  const plan = setup().send(new GeneratePlanQuery(request({ needs: { wheelchair: false, stroller: true }, mustSee: ['smocza-jama'] })));
  assert.ok(!stopsOf(plan).includes('smocza-jama'));
  assert.ok(plan.skipped.some((s) => s.slug === 'smocza-jama'));
});

test('maxHoursPerDay shortens the day', () => {
  const { send } = setup();
  const full = send(new GeneratePlanQuery(request()));
  const short = send(new GeneratePlanQuery(request({ maxHoursPerDay: 4 })));
  assert.ok(stopsOf(short).length < stopsOf(full).length);
  const last = short.days[0].items.filter((item) => item.kind === 'visit').at(-1);
  // The day starts at 10:00, when the first place opens: 3 hours of visits and a lunch break.
  assert.ok(last && last.kind === 'visit' && last.end <= '13:00');
});

test('the same request gives the same plan', () => {
  const { send } = setup();
  const input = request({ days: 2, childrenAges: [5, 8, 12], interests: ['zabytki'] });
  assert.deepEqual(send(new GeneratePlanQuery(input)), send(new GeneratePlanQuery(input)));
});

test('reschedule keeps the order chosen by the user, shows warnings and skips unknown places', () => {
  const { send } = setup();
  const days = [['barbakan', 'nie-ma-takiego', 'smocza-jama', 'rynek-glowny', 'collegium-maius']];
  const plan = send(new ReschedulePlanQuery(request({ startTime: '14:00' }), days));
  assert.deepEqual(plan.days[0].stops, ['barbakan', 'smocza-jama', 'rynek-glowny', 'collegium-maius']);
  assert.deepEqual(plan.skipped, []);
  const visits = plan.days[0].items.filter((item) => item.kind === 'visit');
  assert.equal(visits[3].warning, 'Zamykają o 15:00');
  const walks = plan.days[0].items.filter((item) => item.kind === 'walk');
  assert.equal(walks.length, 3);
  assert.ok(walks.every((walk) => walk.minutes >= 5 && walk.minutes % 5 === 0));

  assert.equal(send(new ReschedulePlanQuery(request({ startDate: '2026-11-23' }), [['barbakan']])).days[0].items[0].kind, 'visit');
  const closed = send(new ReschedulePlanQuery(request({ startDate: '2026-11-23' }), [['planty', 'barbakan']])).days[0].items[2];
  assert.ok(closed.kind === 'visit' && closed.warning === 'W tym dniu nieczynne');
  const early = send(new ReschedulePlanQuery(request({ startTime: '08:00' }), [['planty', 'barbakan']])).days[0].items[2];
  assert.ok(early.kind === 'visit' && early.warning === 'Otwarte od 10:00');

  send(new UpdateAttractionCommand('barbakan', { status: 'archived' }));
  assert.deepEqual(send(new ReschedulePlanQuery(request(), days)).days[0].stops, ['smocza-jama', 'rynek-glowny', 'collegium-maius']);
});

test('a generated plan has no timing warnings and survives rescheduling unchanged', () => {
  const { send } = setup();
  for (const input of [request(), request({ days: 3, childrenAges: [5] }), request({ startDate: '2026-11-23', budget: 'low' })]) {
    const plan = send(new GeneratePlanQuery(input));
    // A note about a long walk is advice, not a timing problem, and may stay.
    for (const day of plan.days)
      for (const item of day.items)
        if (item.kind === 'visit') assert.doesNotMatch(item.warning ?? '', /Zamykają|Otwarte od|nieczynne/);
    assert.deepEqual(send(new ReschedulePlanQuery(input, plan.days.map((day) => day.stops))).days, plan.days);
  }
});

test('five intense days leave no day empty and no visit outside opening hours', () => {
  const { send } = setup();
  const plan = send(new GeneratePlanQuery(request({ days: 5, pace: 'intense' })));
  for (const day of plan.days) {
    assert.ok(day.stops.length > 0, `empty day ${day.date}`);
    for (const item of day.items)
      if (item.kind === 'visit') assert.doesNotMatch(item.warning ?? '', /Zamykają|Otwarte od|nieczynne/);
  }
});

test('spare time is not filled with places that clearly do not fit: outdoors in the rain, far from the centre', () => {
  const { send } = setup();
  const rainy = stopsOf(send(new GeneratePlanQuery(request({ rain: true, childrenAges: [5, 8] }))));
  assert.ok(rainy.length > 0);
  for (const slug of rainy) assert.equal(send(new FindAttractionQuery(slug))?.indoor, true, slug);

  assert.ok(!stopsOf(send(new GeneratePlanQuery(request({ days: 2 })))).includes('nowa-huta'));
  assert.ok(stopsOf(send(new GeneratePlanQuery(request({ mustSee: ['nowa-huta'] })))).includes('nowa-huta'));
});

test('free entry and events are marked on the visit', () => {
  const { send } = setup();
  const items = send(new ReschedulePlanQuery(request(), [['muzeum-narodowe', 'bazylika-mariacka']])).days[0].items;
  assert.ok(items[0].kind === 'visit' && items[0].freeEntry);
  const mariacka = items.find((item) => item.kind === 'visit' && item.slug === 'bazylika-mariacka');
  assert.ok(mariacka?.kind === 'visit' && mariacka.event === 'Hejnał mariacki o 12:00' && !mariacka.freeEntry);
});

test('alternatives are up to three places outside the plan, from the same category', () => {
  const { send } = setup();
  const days = [['mocak', 'smocza-jama']];
  const options = send(new FindAlternativesQuery(request(), days, 'mocak'));
  assert.equal(options.length, 3);
  assert.ok(options.every((a) => a.category === 'muzea' && a.slug !== 'mocak'));
  assert.equal(options[0].slug, 'fabryka-schindlera');
  assert.ok(send(new FindAlternativesQuery(request({ childrenAges: [5] }), days, 'mocak')).every((a) => a.slug !== 'fabryka-schindlera'));
  send(new UpdateAttractionCommand('fabryka-schindlera', { status: 'closed' }));
  assert.ok(send(new FindAlternativesQuery(request(), days, 'mocak')).every((a) => a.slug !== 'fabryka-schindlera'));
});
