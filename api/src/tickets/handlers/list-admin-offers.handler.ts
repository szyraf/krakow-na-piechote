import { Injectable } from '@nestjs/common';
import { OfferCatalog } from '../offer-catalog';
import type { AdminOffer } from '../tickets.contract';

/** Every offer with its source price and markup, for the admin panel. */
@Injectable()
export class ListAdminOffersHandler {
  constructor(private readonly offers: OfferCatalog) {}

  execute(): AdminOffer[] {
    return this.offers.all().map((o) => this.offers.toAdmin(o));
  }
}
