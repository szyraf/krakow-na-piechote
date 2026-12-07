// ponytail: greedy selection and nearest neighbour, walks in a straight line.
import {
  addDays,
  fromMinutes,
  hoursOn,
  isFreeOn,
  SLOW_WALK_SPEED_KMH,
  toMinutes,
  WALK_SPEED_KMH,
  walkKm,
  walkMinutes,
  weekdayOf,
} from '../common';
import type { Attraction, EventItem } from '../attractions/attractions.contract';
import type { Plan, PlanDay, PlanItem, PlanRequest } from './planner.contract';

// Pure functions: no database, no randomness, no current time. Same input, same plan.
// `catalog` is always the list of active attractions in data order.

const PACE_LIMIT_MIN = { relaxed: 360, normal: 480, intense: 600 };
const LUNCH_MIN = 60;
const LUNCH_FROM_MIN = 12 * 60;
const SELECTION_WALK_MIN = 15;
const MAX_WAIT_MIN = 30;
/** A walk longer than this gets a note suggesting public transport. */
const LONG_WALK_MIN = 45;
/** A place further than this on foot from the middle of the catalogue counts as far away. */
const FAR_WALK_MIN = 60;
/** Taken off a far place: more than any other reason can give back, short of the must-see list. */
const FAR_PENALTY = 10;
/** Score at which a place does not suit the group and is left out of automatic plans. */
const MISMATCH_POINTS = -2;

const NO_TIME = 'nie zmieściło się w czasie';
const CLOSED_ALL_DAYS = 'w wybranych dniach nieczynne';
const NOTES = [
  'Godziny otwarcia i ceny to dane demonstracyjne. Przed wyjściem sprawdź je na stronie atrakcji.',
  'Czasy przejść liczymy w linii prostej z zapasem, bez prawdziwych tras.',
];

type Skipped = Plan['skipped'][number];
type Visit = Extract<PlanItem, { kind: 'visit' }>;

const round1 = (n: number) => Math.round(n * 10) / 10;
const skip = (a: { slug: string; name: string }, reason: string): Skipped => ({ slug: a.slug, name: a.name, reason });

/** Minutes of visits and walks that fit in one day, lunch already taken out. */
const visitBudget = (r: PlanRequest) => (r.maxHoursPerDay ? r.maxHoursPerDay * 60 : PACE_LIMIT_MIN[r.pace]) - LUNCH_MIN;
const speed = (r: PlanRequest) =>
  r.pace === 'relaxed' || r.childrenAges.some((age) => age < 8) ? SLOW_WALK_SPEED_KMH : WALK_SPEED_KMH;
const tripDates = (r: PlanRequest) => Array.from({ length: r.days }, (_, i) => addDays(r.startDate, i));

const partsOf = (slug: string, catalog: Attraction[]) => catalog.filter((a) => a.parentSlug === slug);

/** A complex on a list stands for all of its parts. */
const expand = (slugs: string[], catalog: Attraction[]) =>
  slugs.flatMap((slug) => {
    const parts = partsOf(slug, catalog);
    return parts.length ? parts.map((p) => p.slug) : [slug];
  });

/** Attractions that can be planned at all: no complexes (their parts stay), nothing the user wants to avoid. */
function pool(catalog: Attraction[], request: PlanRequest): Attraction[] {
  const avoid = new Set(expand(request.avoid, catalog));
  return catalog.filter((a) => !avoid.has(a.slug) && partsOf(a.slug, catalog).length === 0);
}

/** Why the attraction cannot be in this plan, or null when it can. */
function rejection(a: Attraction, r: PlanRequest): string | null {
  if (r.needs.wheelchair && a.accessibility.wheelchair !== 'yes') return 'brak potwierdzonej dostępności dla wózków';
  if (r.needs.stroller && a.accessibility.stroller === 'no') return 'niedostępne z wózkiem dziecięcym';
  const minAge = a.minAge;
  if (minAge !== undefined && r.childrenAges.some((age) => age < minAge)) return 'nieodpowiednie dla wieku dzieci';
  // Picking a place closed on every day of the trip would only take capacity away from places that are open.
  if (tripDates(r).every((date) => hoursOn(a.hours, date) === 'closed')) return CLOSED_ALL_DAYS;
  return null;
}

/** Middle of the catalogue: median latitude and longitude. No city is hard-coded. */
function centreOf(catalog: Attraction[]): { lat: number; lng: number } {
  const median = (values: number[]) => [...values].sort((x, y) => x - y)[Math.floor(values.length / 2)];
  return { lat: median(catalog.map((a) => a.lat)), lng: median(catalog.map((a) => a.lng)) };
}

function score(
  a: Attraction,
  r: PlanRequest,
  mustSee: Set<string>,
  prefer: string[],
  centre: { lat: number; lng: number },
): number {
  let points = 0;
  if (mustSee.has(a.slug)) points += 100;
  if (prefer.includes(a.slug)) points += 2;
  if (r.interests.includes(a.category)) points += 2;
  if (r.childrenAges.length > 0 && a.kids) points += 1;
  if (r.childrenAges.some((age) => age < 10) && !a.kids) points -= 2;
  if (r.rain) points += a.indoor ? 1 : -3;
  if (r.budget === 'low') points += a.paid ? -1 : 1;
  if (r.budget === 'high' && a.paid) points += 1;
  // This is a walking guide: a place over an hour on foot from the middle of the city is planned
  // only when the visitor put it on the must-see list.
  if (walkMinutes(walkKm(centre, a)) > FAR_WALK_MIN) points -= FAR_PENALTY;
  return points;
}

/** Chosen attractions, best first, and the must-see places that did not make it. */
function selectStops(
  catalog: Attraction[],
  request: PlanRequest,
  prefer: string[] = [],
): { stops: Attraction[]; skipped: Skipped[] } {
  const mustSee = new Set(expand(request.mustSee, catalog));
  const skipped: Skipped[] = [];
  const fit: Attraction[] = [];
  for (const a of pool(catalog, request)) {
    const reason = rejection(a, request);
    if (!reason) fit.push(a);
    else if (mustSee.has(a.slug)) skipped.push(skip(a, reason));
  }
  // Array.sort is stable: ties keep data order.
  const centre = centreOf(catalog);
  const ranked = fit
    .map((a) => ({ a, points: score(a, request, mustSee, prefer, centre) }))
    .sort((x, y) => y.points - x.points);

  let capacity = request.days * visitBudget(request);
  const stops: Attraction[] = [];
  for (const { a, points } of ranked) {
    // A clear mismatch (outdoors in the rain, nothing for a small child, far away) is not used to fill spare time.
    if (points <= MISMATCH_POINTS) break;
    const cost = a.durationMin + SELECTION_WALK_MIN;
    if (cost <= capacity) {
      stops.push(a);
      capacity -= cost;
    } else if (mustSee.has(a.slug)) skipped.push(skip(a, NO_TIME));
  }
  return { stops, skipped };
}

/** Walking order cut into days. `stops` come best first, as returned by `selectStops`. */
function orderStops(stops: Attraction[], request: PlanRequest): { days: string[][]; skipped: Skipped[] } {
  const route = stops.slice(0, 1);
  const rest = stops.slice(1);
  while (rest.length > 0) {
    const last = route[route.length - 1];
    let nearest = 0;
    for (let i = 1; i < rest.length; i++) if (walkKm(last, rest[i]) < walkKm(last, rest[nearest])) nearest = i;
    route.push(...rest.splice(nearest, 1));
  }

  const budget = visitBudget(request);
  const minutes = (day: Attraction[]) =>
    day.reduce(
      (sum, a, i) => sum + a.durationMin + (i > 0 ? walkMinutes(walkKm(day[i - 1], a), speed(request)) : 0),
      0,
    );
  const fits = (day: Attraction[], a: Attraction) => minutes([...day, a]) <= budget;

  // The route is cut into days in order. A place closed on the current day waits for a later day
  // (or goes back to an earlier one) instead of taking the space it cannot use.
  const dates = tripDates(request);
  const days: Attraction[][] = dates.map(() => []);
  const skipped: Skipped[] = [];
  let current = 0;
  for (const a of route) {
    const open = dates.map((date) => hoursOn(a.hours, date) !== 'closed');
    let target = days.findIndex((day, i) => i >= current && open[i] && fits(day, a));
    if (target === -1) target = days.findIndex((day, i) => open[i] && fits(day, a));
    if (target === -1) {
      skipped.push(skip(a, open.includes(true) ? NO_TIME : CLOSED_ALL_DAYS));
      continue;
    }
    days[target].push(a);
    if (open[current] && target > current) current = target;
  }
  return { days: days.map((day) => day.map((a) => a.slug)), skipped };
}

/** Clock times for the given order. Moves and removes nothing; slugs missing from the catalog are left out. */
export function schedule(days: string[][], catalog: Attraction[], request: PlanRequest, events: EventItem[]): Plan {
  const bySlug = new Map(catalog.map((a) => [a.slug, a]));
  const planDays = days.map((slugs, dayIndex): PlanDay => {
    const date = addDays(request.startDate, dayIndex);
    const items: PlanItem[] = [];
    const stops: string[] = [];
    let now = toMinutes(request.startTime);
    let walked = 0;
    let previous: Attraction | undefined;
    let lunchDone = false;

    for (const slug of slugs) {
      const a = bySlug.get(slug);
      if (!a) continue;
      let walk = 0;
      if (previous) {
        const distance = walkKm(previous, a);
        walk = walkMinutes(distance, speed(request));
        items.push({ kind: 'walk', minutes: walk, km: round1(distance) });
        now += walk;
        walked += distance;
      }

      let warning: string | null = null;
      const hours = hoursOn(a.hours, date);
      if (hours === 'closed') warning = 'W tym dniu nieczynne';
      else if (hours !== 'always') {
        const open = toMinutes(hours[0]);
        if (now < open) {
          // The day begins when its first place opens: no warning however long the wait.
          if (!previous || open - now <= MAX_WAIT_MIN) now = open;
          else warning = `Otwarte od ${hours[0]}`;
        }
        if (!warning && now + a.durationMin > toMinutes(hours[1])) warning = `Zamykają o ${hours[1]}`;
      }
      if (!warning && walk > LONG_WALK_MIN) warning = `Daleko pieszo, ok. ${walk} min. Rozważ tramwaj lub autobus.`;

      const end = now + a.durationMin;
      const event = events.find(
        (e) => e.attractionSlug === slug && (e.weekday === null || e.weekday === weekdayOf(date)),
      );
      items.push({
        kind: 'visit',
        start: fromMinutes(now),
        end: fromMinutes(end),
        slug,
        name: a.name,
        short: a.short,
        lat: a.lat,
        lng: a.lng,
        photo: a.photo,
        paid: a.paid,
        freeEntry: isFreeOn(a.freeDays, date),
        warning,
        event: event ? `${event.title} o ${event.start}` : null,
      });
      stops.push(slug);
      now = end;
      previous = a;

      if (!lunchDone && end >= LUNCH_FROM_MIN) {
        items.push({ kind: 'break', label: 'Przerwa na obiad', start: fromMinutes(now), end: fromMinutes(now + LUNCH_MIN) });
        now += LUNCH_MIN;
        lunchDone = true;
      }
    }
    // A lunch break after the last visit of the day plans nothing: the day is over.
    if (items.at(-1)?.kind === 'break') items.pop();
    return { date, stops, items, walkKm: round1(walked) };
  });

  const notes = [...NOTES];
  if (request.needs.wheelchair) {
    const unconfirmed = catalog.filter(
      (a) => partsOf(a.slug, catalog).length === 0 && a.accessibility.wheelchair !== 'yes',
    ).length;
    notes.push(`Pominięto miejsca bez potwierdzonej dostępności dla wózków: ${unconfirmed}.`);
  }
  return { days: planDays, skipped: [], notes };
}

const isVisit = (item: PlanItem): item is Visit => item.kind === 'visit';
const mistimed = (visit: Visit) => /^(Zamykają o|Otwarte od|W tym dniu nieczynne)/.test(visit.warning ?? '');
const mistimedVisits = (plan: Plan) => plan.days.flatMap((day) => day.items).filter(isVisit).filter(mistimed);

/** Minutes from the start of the first visit to the end of the last one. */
function dayLength(day: PlanDay): number {
  const visits = day.items.filter(isVisit);
  return visits.length === 0 ? 0 : toMinutes(visits[visits.length - 1].end) - toMinutes(visits[0].start);
}

export function generate(catalog: Attraction[], request: PlanRequest, prefer: string[], events: EventItem[]): Plan {
  const selected = selectStops(catalog, request, prefer);
  const ordered = orderStops(selected.stops, request);
  const skipped = [...selected.skipped, ...ordered.skipped];
  const limit = visitBudget(request) + LUNCH_MIN;
  let days = ordered.days;
  let plan = schedule(days, catalog, request, events);

  // The walking order knows nothing about opening hours, so some visits come before opening or end after closing.
  // Each of them is tried in every other spot (the end of its own day first, then every position of every day).
  // The first spot where it fits, nothing else breaks and no day grows past the limit wins.
  // A visit that fits nowhere leaves the plan. Every round either fixes a visit or removes one, so the loop ends.
  for (let [visit] = mistimedVisits(plan); visit; [visit] = mistimedVisits(plan)) {
    const { slug } = visit;
    const before = mistimedVisits(plan).length;
    const home = days.findIndex((day) => day.includes(slug));
    const without = days.map((day) => day.filter((s) => s !== slug));
    const spots = without.flatMap((day, d) => [day.length, ...day.keys()].map((position) => ({ d, position })));
    spots.sort((x, y) => Number(x.d !== home) - Number(y.d !== home));

    let moved: { days: string[][]; plan: Plan } | undefined;
    for (const { d, position } of spots) {
      const tried = without.map((day, i) => (i === d ? [...day.slice(0, position), slug, ...day.slice(position)] : day));
      const result = schedule(tried, catalog, request, events);
      const withinLimit = result.days.every((day, i) => dayLength(day) <= Math.max(limit, dayLength(plan.days[i])));
      if (mistimedVisits(result).length < before && withinLimit) {
        moved = { days: tried, plan: result };
        break;
      }
    }
    if (!moved) skipped.push(skip(visit, visit.warning ?? ''));
    days = moved?.days ?? without;
    plan = moved?.plan ?? schedule(without, catalog, request, events);
  }
  return { ...plan, skipped };
}

/** Up to three places nearest to `target` that pass the hard filters and are not in the plan. */
export function alternatives(
  catalog: Attraction[],
  request: PlanRequest,
  planned: string[],
  target: Attraction,
): Attraction[] {
  const free = pool(catalog, request).filter(
    (a) => a.slug !== target.slug && !planned.includes(a.slug) && !rejection(a, request),
  );
  const sameCategory = free.filter((a) => a.category === target.category);
  return (sameCategory.length > 0 ? sameCategory : free)
    .sort((x, y) => walkKm(target, x) - walkKm(target, y))
    .slice(0, 3);
}
