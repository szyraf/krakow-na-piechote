import type { Attraction } from '../attractions/attractions.contract';
import { walkKm, walkMinutes } from '../common';
import type { StoredTour } from '../database/tables';
import type { Tour } from './tours.contract';

/** Only active stops are shown. A tour left with fewer than two is not a walk any more, so it is null. */
export function buildTour({ stops: slugs, ...tour }: StoredTour, active: Attraction[]): Tour | null {
  const stops = slugs.flatMap((slug) => active.find((a) => a.slug === slug) ?? []);
  if (stops.length < 2) return null;
  let distanceKm = 0;
  let walkMin = 0;
  for (let i = 1; i < stops.length; i++) {
    const legKm = walkKm(stops[i - 1], stops[i]);
    distanceKm += legKm;
    walkMin += walkMinutes(legKm);
  }
  const visitMin = stops.reduce((sum, a) => sum + a.durationMin, 0);
  return {
    ...tour,
    stops,
    walkKm: Math.round(distanceKm * 10) / 10,
    walkMin,
    visitMin,
    totalMin: visitMin + walkMin,
    paidStops: stops.filter((a) => a.paid).length,
  };
}
