import { Injectable } from '@nestjs/common';
import { ListActiveAttractionsQuery } from '../../attractions/handlers/list-active-attractions.handler';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import type { Money } from '../../shared.contract';
import { OfferCatalog } from '../offer-catalog';

/** Lowest selling price per active attraction, for "od 12,00 zł" on cards. */
export class ListLowestPricesQuery extends Request<Record<string, Money>> {}

@Injectable()
@Handles(ListLowestPricesQuery)
export class ListLowestPricesHandler implements RequestHandler<ListLowestPricesQuery> {
  constructor(
    private readonly mediator: Mediator,
    private readonly offers: OfferCatalog,
  ) {}

  execute(): Record<string, Money> {
    const lowest: Record<string, Money> = {};
    for (const attraction of this.mediator.send(new ListActiveAttractionsQuery())) {
      const prices = this.offers.activeFor(attraction.slug).map((o) => this.offers.priceOf(o));
      if (prices.length) lowest[attraction.slug] = Math.min(...prices);
    }
    return lowest;
  }
}
