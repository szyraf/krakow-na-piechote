import { Injectable } from '@nestjs/common';
import { AttractionCatalog } from '../../attractions/attraction-catalog';
import type { Money } from '../../shared.contract';
import { OfferCatalog } from '../offer-catalog';

/** Lowest selling price per active attraction, for "od 12,00 zł" on cards. */
@Injectable()
export class ListLowestPricesHandler {
  constructor(
    private readonly attractions: AttractionCatalog,
    private readonly offers: OfferCatalog,
  ) {}

  execute(): Record<string, Money> {
    const lowest: Record<string, Money> = {};
    for (const attraction of this.attractions.active()) {
      const prices = this.offers.activeFor(attraction.slug).map((o) => this.offers.priceOf(o));
      if (prices.length) lowest[attraction.slug] = Math.min(...prices);
    }
    return lowest;
  }
}
