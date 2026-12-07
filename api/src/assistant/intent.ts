import { normalize } from '../common';
import type { Attraction, CategorySlug } from '../attractions/attractions.contract';
import type { Pace, PlanRequest } from '../planner/planner.contract';

/** One understood instruction: a line for the user and the edit it makes in the plan request. */
type Change = { text: string; apply: (request: PlanRequest) => void };

const PACES: Pace[] = ['relaxed', 'normal', 'intense'];
const CATEGORY_NAME: Record<CategorySlug, string> = {
  zabytki: 'Zabytki',
  koscioly: 'Kościoły i synagogi',
  muzea: 'Muzea',
  'parki-i-widoki': 'Parki i punkty widokowe',
  'place-i-dzielnice': 'Place i dzielnice',
};
const ALL_CATEGORIES = Object.keys(CATEGORY_NAME) as CategorySlug[];
const LESS_OF: [keyword: string, category: CategorySlug][] = [
  ['muze', 'muzea'],
  ['koscio', 'koscioly'],
  ['synagog', 'koscioly'],
  ['park', 'parki-i-widoki'],
  ['zabytk', 'zabytki'],
];
const MORE_OF: [keyword: string, category: CategorySlug][] = [
  ['muze', 'muzea'],
  ['koscio', 'koscioly'],
  ['park', 'parki-i-widoki'],
  ['widok', 'parki-i-widoki'],
  ['zabytk', 'zabytki'],
  ['plac', 'place-i-dzielnice'],
];
/** Name words too common to identify a place. */
const GENERIC_WORD = /^(krako|muzeu|kosci|bazyl|synag|glown)/;
const STEM = 5;

const words = (text: string) => normalize(text).split(/[^a-z0-9]+/).filter((w) => w.length >= STEM);

/**
 * The place the message names. Polish inflection changes word endings ("Wawelu", "Smoczą Jamę"),
 * so words are compared by their first five letters.
 */
function findPlace(messageWords: string[], places: Attraction[]): Attraction | undefined {
  const stems = new Set(messageWords.map((w) => w.slice(0, STEM)));
  let best: Attraction | undefined;
  let bestHits = 0;
  for (const place of places) {
    const hits = words(place.name).filter((w) => !GENERIC_WORD.test(w) && stems.has(w.slice(0, STEM))).length;
    if (hits > bestHits) {
      best = place;
      bestHits = hits;
    }
  }
  return best;
}

function shiftPace(request: PlanRequest, step: -1 | 1): void {
  request.pace = PACES[Math.min(PACES.length - 1, Math.max(0, PACES.indexOf(request.pace) + step))];
}

/**
 * `catalog`: active attractions in data order. `currentStops`: slugs of the visits in the current plan.
 * One message can hit several rules. An empty list means the message was not understood.
 */
// ponytail: keyword rules, no language model.
export function parseIntent(message: string, catalog: Attraction[], currentStops: string[]): Change[] {
  const text = normalize(message);
  const messageWords = words(message);
  const current = catalog.filter((a) => currentStops.includes(a.slug));
  const partSlugs = (a: Attraction) => catalog.filter((p) => p.parentSlug === a.slug).map((p) => p.slug);
  /** A complex stands for all of its parts. */
  const slugsOf = (a: Attraction) => (partSlugs(a).length > 0 ? partSlugs(a) : [a.slug]);
  const avoidCurrent = (unwanted: (a: Attraction) => boolean) => (request: PlanRequest) => {
    request.avoid.push(...current.filter(unwanted).map((a) => a.slug));
  };
  const changes: Change[] = [];

  if (/pada|deszcz|leje|burz|pod dach/.test(text)) {
    const avoidOutdoor = avoidCurrent((a) => !a.indoor);
    changes.push({
      text: 'Tryb na deszcz: wybieram miejsca pod dachem',
      apply: (request) => {
        request.rain = true;
        avoidOutdoor(request);
      },
    });
  }
  if (/mniej chodz|wolniej|spokojn|zmecz|mniej atrakcji/.test(text))
    changes.push({ text: 'Spokojniejsze tempo', apply: (request) => shiftPace(request, -1) });
  if (/wiecej atrakcji|intensywn|szybciej/.test(text))
    changes.push({ text: 'Więcej zwiedzania', apply: (request) => shiftPace(request, 1) });
  if (/tani|budzet|oszczedn|za drogo|darmow|bezplatn/.test(text))
    changes.push({
      text: 'Wybieram tańsze i bezpłatne miejsca',
      apply: (request) => {
        request.budget = 'low';
      },
    });

  const hoursMatch = /(\d+)\s*godzin/.exec(text);
  if (hoursMatch) {
    const hours = Math.min(12, Math.max(2, Number(hoursMatch[1])));
    changes.push({
      text: `Dzień skrócony do ${hours} godzin`,
      apply: (request) => {
        request.maxHoursPerDay = hours;
      },
    });
  }

  // The wheelchair rule goes first: "wózkiem inwalidzkim" would otherwise be read as a pushchair.
  if (/inwalidz|na wozku|niepelnosprawn/.test(text))
    changes.push({
      text: 'Tylko miejsca z potwierdzoną dostępnością dla wózków',
      apply: (request) => {
        request.needs.wheelchair = true;
      },
    });
  else if (/wozek dzieciecy|wozkiem|spacerowk/.test(text))
    changes.push({
      text: 'Pomijam miejsca niedostępne z wózkiem dziecięcym',
      apply: (request) => {
        request.needs.stroller = true;
      },
    });

  // Not the bare "dziec": it would match "wózek dziecięcy".
  if (/dla dzieci|z dziecmi|dzieci wola|interaktywn/.test(text))
    changes.push({ text: 'Zamieniam miejsca nieciekawe dla dzieci', apply: avoidCurrent((a) => !a.kids) });

  const lessOf = new Set(
    LESS_OF.filter(([keyword]) => new RegExp(`\\b(bez\\b|nie chce|mniej\\b).{0,20}${keyword}`).test(text)).map(
      ([, category]) => category,
    ),
  );
  for (const category of lessOf) {
    const avoidCategory = avoidCurrent((a) => a.category === category);
    changes.push({
      text: `Bez: ${CATEGORY_NAME[category]}`,
      apply: (request) => {
        // Empty interests mean "everything", so leaving one out has to name all the others.
        const interests = request.interests.length > 0 ? request.interests : ALL_CATEGORIES;
        request.interests = interests.filter((c) => c !== category);
        avoidCategory(request);
      },
    });
  }
  const moreOf = new Set(
    MORE_OF.filter(([keyword]) => new RegExp(`(wiecej|lubimy|chcemy).{0,20}${keyword}`).test(text)).map(
      ([, category]) => category,
    ),
  );
  for (const category of moreOf)
    if (!lessOf.has(category))
      changes.push({
        text: `Więcej: ${CATEGORY_NAME[category]}`,
        apply: (request) => {
          if (!request.interests.includes(category)) request.interests.push(category);
        },
      });

  // "Nie chcę zobaczyć" is a removal. A message with an adding verb is read as an addition only.
  const adding = /dodaj|(?<!nie )chce zobaczyc|koniecznie/.test(text);
  if (!adding && /\b(usun|pomin|nie chce)|\bbez\b/.test(text)) {
    const inPlan = catalog.filter((a) => slugsOf(a).some((slug) => currentStops.includes(slug)));
    const place = findPlace(messageWords, inPlan);
    if (place) {
      const slugs = slugsOf(place);
      changes.push({
        text: `Usuwam: ${place.name}`,
        apply: (request) => {
          request.mustSee = request.mustSee.filter((s) => s !== place.slug && !slugs.includes(s));
          request.avoid.push(...slugs);
        },
      });
    }
  }
  if (adding) {
    const place = findPlace(messageWords, catalog);
    if (place) {
      const slugs = slugsOf(place);
      changes.push({
        text: `Dodaję: ${place.name}`,
        apply: (request) => {
          request.avoid = request.avoid.filter((s) => s !== place.slug && !slugs.includes(s));
          request.mustSee.push(...slugs);
        },
      });
    }
  }
  return changes;
}
