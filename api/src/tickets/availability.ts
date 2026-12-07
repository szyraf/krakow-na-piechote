import type { Attraction } from '../attractions/attractions.contract';
import { hoursOn, isFreeOn } from '../common';
import type { IsoDate } from '../shared.contract';

export const NOT_ON_OFFER = 'Atrakcja nie jest obecnie w ofercie.';
export const CLOSED = 'W tym dniu nieczynne.';
export const FREE = 'W tym dniu wstęp jest bezpłatny. Bilet nie jest potrzebny.';

/** Why no ticket can be sold for this attraction (on this day), or null when tickets are on sale. */
export function blockedOn(attraction: Attraction, date?: IsoDate): string | null {
  if (attraction.status !== 'active') return NOT_ON_OFFER;
  if (!date) return null;
  if (hoursOn(attraction.hours, date) === 'closed') return CLOSED;
  return isFreeOn(attraction.freeDays, date) ? FREE : null;
}
