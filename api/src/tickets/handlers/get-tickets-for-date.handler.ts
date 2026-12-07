import { Injectable, NotFoundException } from '@nestjs/common';
import { FindAttractionQuery } from '../../attractions/handlers/find-attraction.handler';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import type { IsoDate } from '../../shared.contract';
import { blockedOn, CLOSED, FREE } from '../availability';
import { OfferCatalog } from '../offer-catalog';
import type { TicketsForDate } from '../tickets.contract';

/** Offers of one attraction. With a date, none on a closed or free day, with a note saying why. */
export class GetTicketsForDateQuery extends Request<TicketsForDate> {
  constructor(
    readonly attractionSlug: string,
    readonly date?: IsoDate,
  ) {
    super();
  }
}

@Injectable()
@Handles(GetTicketsForDateQuery)
export class GetTicketsForDateHandler implements RequestHandler<GetTicketsForDateQuery> {
  constructor(
    private readonly mediator: Mediator,
    private readonly offers: OfferCatalog,
  ) {}

  execute({ attractionSlug, date }: GetTicketsForDateQuery): TicketsForDate {
    const attraction = this.mediator.send(new FindAttractionQuery(attractionSlug));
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
