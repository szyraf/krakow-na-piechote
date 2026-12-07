import { Injectable } from '@nestjs/common';
import { FindAttractionQuery } from '../../attractions/handlers/find-attraction.handler';
import { addDays, today } from '../../common';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import type { IsoDate } from '../../shared.contract';
import { blockedOn, NOT_ON_OFFER } from '../availability';
import { OfferCatalog } from '../offer-catalog';
import type { QuotedLine } from '../tickets.contract';

const OFFER_GONE = 'Oferta nie jest już dostępna.';
const DATE_OUT_OF_RANGE = 'Datę wizyty wybierz od dziś do 365 dni naprzód.';

/** Current prices and availability for lines already sitting in a cart. */
export class QuoteCartQuery extends Request<QuotedLine[]> {
  constructor(readonly items: { offerId: string; visitDate: IsoDate }[]) {
    super();
  }
}

@Injectable()
@Handles(QuoteCartQuery)
export class QuoteCartHandler implements RequestHandler<QuoteCartQuery> {
  constructor(
    private readonly mediator: Mediator,
    private readonly offers: OfferCatalog,
  ) {}

  execute({ items }: QuoteCartQuery): QuotedLine[] {
    return items.map(({ offerId, visitDate }) => {
      const offer = this.offers.find(offerId);
      if (!offer?.active) return { offerId, visitDate, title: 'Oferta niedostępna', price: 0, ok: false, note: OFFER_GONE };
      const attraction = this.mediator.send(new FindAttractionQuery(offer.attractionSlug));
      // Same window as POST /orders, so a stale cart line is caught here and not at payment.
      const outOfRange = visitDate < today() || visitDate > addDays(today(), 365);
      const note = outOfRange ? DATE_OUT_OF_RANGE : attraction ? blockedOn(attraction, visitDate) : NOT_ON_OFFER;
      return {
        offerId,
        visitDate,
        title: this.offers.titleOf(offer),
        price: this.offers.priceOf(offer),
        ok: note === null,
        note,
      };
    });
  }
}
