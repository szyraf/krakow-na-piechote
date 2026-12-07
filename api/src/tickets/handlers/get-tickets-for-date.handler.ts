import { Injectable, NotFoundException } from '@nestjs/common';
import { AttractionCatalog } from '../../attractions/attraction-catalog';
import type { IsoDate } from '../../shared.contract';
import { blockedOn, CLOSED, FREE } from '../availability';
import { OfferCatalog } from '../offer-catalog';
import type { TicketsForDate } from '../tickets.contract';

/** Offers of one attraction. With a date, none on a closed or free day, with a note saying why. */
@Injectable()
export class GetTicketsForDateHandler {
  constructor(
    private readonly attractions: AttractionCatalog,
    private readonly offers: OfferCatalog,
  ) {}

  execute(attractionSlug: string, date?: IsoDate): TicketsForDate {
    const attraction = this.attractions.find(attractionSlug);
    if (!attraction || attraction.status === 'draft') throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    const blocked = blockedOn(attraction, date);
    return {
      offers: blocked ? [] : this.offers.activeFor(attractionSlug).map((o) => this.offers.toPublic(o)),
      freeEntry: blocked === FREE,
      closed: blocked === CLOSED,
      note: blocked,
    };
  }
}
