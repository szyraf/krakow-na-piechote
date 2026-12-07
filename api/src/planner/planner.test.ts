import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from '../testing';
import type { Plan, PlanRequest } from './planner.contract';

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
  const { attractions, planner } = setup();
  const plan = planner.generate.execute(request({ needs: { wheelchair: true, stroller: false }, days: 2 }));
  assert.ok(stopsOf(plan).length > 0);
  for (const slug of stopsOf(plan)) assert.equal(attractions.catalog.find(slug)?.accessibility.wheelchair, 'yes');
  assert.ok(plan.notes.some((note) => /^Pominięto miejsca bez potwierdzonej dostępności dla wózków: \d+\.$/.test(note)));
});

test('a family with a five-year-old gets Smocza Jama and never Fabryka Schindlera', () => {
  const { planner } = setup();
  const stops = stopsOf(planner.generate.execute(request({ childrenAges: [5] })));
  assert.ok(stops.includes('smocza-jama'));
  assert.ok(!stops.includes('fabryka-schindlera'));

  const forced = planner.generate.execute(request({ childrenAges: [5], mustSee: ['fabryka-schindlera'] }));
  assert.ok(!stopsOf(forced).includes('fabryka-schindlera'));
  assert.equal(forced.skipped.find((s) => s.slug === 'fabryka-schindlera')?.reason, 'nieodpowiednie dla wieku dzieci');
});

test('the plan has as many days as requested, each on its own date', () => {
  const plan = setup().planner.generate.execute(request({ days: 3 }));
  assert.deepEqual(plan.days.map((day) => day.date), ['2026-11-24', '2026-11-25', '2026-11-26']);
  assert.ok(plan.days.every((day) => day.stops.length > 0));
});

test('every day has one lunch break after the first visit ending at noon or later', () => {
  const plan = setup().planner.generate.execute(request({ days: 2 }));
  for (const day of plan.days) {
    const breaks = day.items.filter((item) => item.kind === 'break');
    assert.equal(breaks.length, 1);
    assert.equal(breaks[0].label, 'Przerwa na obiad');
    const before = day.items[day.items.indexOf(breaks[0]) - 1];
    assert.ok(before.kind === 'visit' && before.end >= '12:00' && before.end === breaks[0].start);
  }
});

test('a museum closed on Mondays never lands on a Monday', () => {
  const { attractions, planner } = setup();
  const monday = planner.generate.execute(request({ startDate: '2026-11-23', interests: ['muzea'] }));
  assert.ok(stopsOf(monday).length > 0);
  assert.ok(stopsOf(monday).every((slug) => attractions.catalog.find(slug)?.hours?.[1] !== undefined || attractions.catalog.find(slug)?.hours === null));

  // Two days from Monday: the must-see museum moves to Tuesday.
  const twoDays = planner.generate.execute(request({ startDate: '2026-11-23', days: 2, mustSee: ['podziemia-rynku'] }));
  assert.ok(!twoDays.days[0].stops.includes('podziemia-rynku'));
  assert.ok(twoDays.days[1].stops.includes('podziemia-rynku'));

  const onlyMonday = planner.generate.execute(request({ startDate: '2026-11-23', mustSee: ['podziemia-rynku'] }));
  assert.equal(onlyMonday.skipped.find((s) => s.slug === 'podziemia-rynku')?.reason, 'w wybranych dniach nieczynne');
});

test('must-see places are in the plan', () => {
  const stops = stopsOf(setup().planner.generate.execute(request({ mustSee: ['kopiec-krakusa', 'mocak'] })));
  assert.ok(stops.includes('kopiec-krakusa'));
  assert.ok(stops.includes('mocak'));
});

test('a complex on the must-see list stands for its parts', () => {
  const stops = stopsOf(setup().planner.generate.execute(request({ mustSee: ['wawel'], interests: ['parki-i-widoki'] })));
  assert.ok(!stops.includes('wawel'));
  assert.ok(WAWEL_PARTS.every((slug) => stops.includes(slug)));

  const avoided = stopsOf(setup().planner.generate.execute(request({ avoid: ['wawel'] })));
  assert.ok(WAWEL_PARTS.every((slug) => !avoided.includes(slug)));
});

test('a pushchair removes Smocza Jama', () => {
  const plan = setup().planner.generate.execute(request({ needs: { wheelchair: false, stroller: true }, mustSee: ['smocza-jama'] }));
  assert.ok(!stopsOf(plan).includes('smocza-jama'));
  assert.ok(plan.skipped.some((s) => s.slug === 'smocza-jama'));
});

test('maxHoursPerDay shortens the day', () => {
  const { planner } = setup();
  const full = planner.generate.execute(request());
  const short = planner.generate.execute(request({ maxHoursPerDay: 4 }));
  assert.ok(stopsOf(short).length < stopsOf(full).length);
  const last = short.days[0].items.filter((item) => item.kind === 'visit').at(-1);
  // The day starts at 10:00, when the first place opens: 3 hours of visits and a lunch break.
  assert.ok(last && last.kind === 'visit' && last.end <= '13:00');
});

test('the same request gives the same plan', () => {
  const { planner } = setup();
  const input = request({ days: 2, childrenAges: [5, 8, 12], interests: ['zabytki'] });
  assert.deepEqual(planner.generate.execute(input), planner.generate.execute(input));
});

test('reschedule keeps the order chosen by the user, shows warnings and skips unknown places', () => {
  const { attractions, planner } = setup();
  const days = [['barbakan', 'nie-ma-takiego', 'smocza-jama', 'rynek-glowny', 'collegium-maius']];
  const plan = planner.reschedule.execute(request({ startTime: '14:00' }), days);
  assert.deepEqual(plan.days[0].stops, ['barbakan', 'smocza-jama', 'rynek-glowny', 'collegium-maius']);
  assert.deepEqual(plan.skipped, []);
  const visits = plan.days[0].items.filter((item) => item.kind === 'visit');
  assert.equal(visits[3].warning, 'Zamykają o 15:00');
  const walks = plan.days[0].items.filter((item) => item.kind === 'walk');
  assert.equal(walks.length, 3);
  assert.ok(walks.every((walk) => walk.minutes >= 5 && walk.minutes % 5 === 0));

  assert.equal(planner.reschedule.execute(request({ startDate: '2026-11-23' }), [['barbakan']]).days[0].items[0].kind, 'visit');
  const closed = planner.reschedule.execute(request({ startDate: '2026-11-23' }), [['planty', 'barbakan']]).days[0].items[2];
  assert.ok(closed.kind === 'visit' && closed.warning === 'W tym dniu nieczynne');
  const early = planner.reschedule.execute(request({ startTime: '08:00' }), [['planty', 'barbakan']]).days[0].items[2];
  assert.ok(early.kind === 'visit' && early.warning === 'Otwarte od 10:00');

  attractions.update.execute('barbakan', { status: 'archived' });
  assert.deepEqual(planner.reschedule.execute(request(), days).days[0].stops, ['smocza-jama', 'rynek-glowny', 'collegium-maius']);
});

test('a generated plan has no timing warnings and survives rescheduling unchanged', () => {
  const { planner } = setup();
  for (const input of [request(), request({ days: 3, childrenAges: [5] }), request({ startDate: '2026-11-23', budget: 'low' })]) {
    const plan = planner.generate.execute(input);
    // A note about a long walk is advice, not a timing problem, and may stay.
    for (const day of plan.days)
      for (const item of day.items)
        if (item.kind === 'visit') assert.doesNotMatch(item.warning ?? '', /Zamykają|Otwarte od|nieczynne/);
    assert.deepEqual(planner.reschedule.execute(input, plan.days.map((day) => day.stops)).days, plan.days);
  }
});

test('five intense days leave no day empty and no visit outside opening hours', () => {
  const { planner } = setup();
  const plan = planner.generate.execute(request({ days: 5, pace: 'intense' }));
  for (const day of plan.days) {
    assert.ok(day.stops.length > 0, `empty day ${day.date}`);
    for (const item of day.items)
      if (item.kind === 'visit') assert.doesNotMatch(item.warning ?? '', /Zamykają|Otwarte od|nieczynne/);
  }
});

test('spare time is not filled with places that clearly do not fit: outdoors in the rain, far from the centre', () => {
  const { attractions, planner } = setup();
  const rainy = stopsOf(planner.generate.execute(request({ rain: true, childrenAges: [5, 8] })));
  assert.ok(rainy.length > 0);
  for (const slug of rainy) assert.equal(attractions.catalog.find(slug)?.indoor, true, slug);

  assert.ok(!stopsOf(planner.generate.execute(request({ days: 2 }))).includes('nowa-huta'));
  assert.ok(stopsOf(planner.generate.execute(request({ mustSee: ['nowa-huta'] }))).includes('nowa-huta'));
});

test('free entry and events are marked on the visit', () => {
  const { planner } = setup();
  const items = planner.reschedule.execute(request(), [['muzeum-narodowe', 'bazylika-mariacka']]).days[0].items;
  assert.ok(items[0].kind === 'visit' && items[0].freeEntry);
  const mariacka = items.find((item) => item.kind === 'visit' && item.slug === 'bazylika-mariacka');
  assert.ok(mariacka?.kind === 'visit' && mariacka.event === 'Hejnał mariacki o 12:00' && !mariacka.freeEntry);
});

test('alternatives are up to three places outside the plan, from the same category', () => {
  const { attractions, planner } = setup();
  const days = [['mocak', 'smocza-jama']];
  const options = planner.alternatives.execute(request(), days, 'mocak');
  assert.equal(options.length, 3);
  assert.ok(options.every((a) => a.category === 'muzea' && a.slug !== 'mocak'));
  assert.equal(options[0].slug, 'fabryka-schindlera');
  assert.ok(planner.alternatives.execute(request({ childrenAges: [5] }), days, 'mocak').every((a) => a.slug !== 'fabryka-schindlera'));
  attractions.update.execute('fabryka-schindlera', { status: 'closed' });
  assert.ok(planner.alternatives.execute(request(), days, 'mocak').every((a) => a.slug !== 'fabryka-schindlera'));
});
