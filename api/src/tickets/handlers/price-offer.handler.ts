import { Injectable } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import type { Money } from '../../shared.contract';
import { OfferCatalog } from '../offer-catalog';

type OfferPrice = {
  offerId: string;
  attractionSlug: string;
  active: boolean;
  title: string;
  conditions: string;
  /** The selling price. */
  price: Money;
  /** What the attraction charges us. */
  cost: Money;
};

/** What one ticket of an offer sells for right now and what it costs us, or null for an unknown offer. */
export class PriceOfferQuery extends Request<OfferPrice | null> {
  constructor(readonly offerId: string) {
    super();
  }
}

@Injectable()
@Handles(PriceOfferQuery)
export class PriceOfferHandler implements RequestHandler<PriceOfferQuery> {
  constructor(private readonly offers: OfferCatalog) {}

  execute({ offerId }: PriceOfferQuery): OfferPrice | null {
    const offer = this.offers.find(offerId);
    if (!offer) return null;
    return {
      offerId: offer.id,
      attractionSlug: offer.attractionSlug,
      active: offer.active,
      title: this.offers.titleOf(offer),
      conditions: offer.conditions,
      price: this.offers.priceOf(offer),
      cost: offer.sourcePrice,
    };
  }
}
