import { Injectable } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { OfferCatalog } from '../offer-catalog';
import type { AdminOffer } from '../tickets.contract';

/** Every offer with its source price and markup, for the admin panel. */
export class ListAdminOffersQuery extends Request<AdminOffer[]> {}

@Injectable()
@Handles(ListAdminOffersQuery)
export class ListAdminOffersHandler implements RequestHandler<ListAdminOffersQuery> {
  constructor(private readonly offers: OfferCatalog) {}

  execute(): AdminOffer[] {
    return this.offers.all().map((o) => this.offers.toAdmin(o));
  }
}
