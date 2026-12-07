import { Module } from '@nestjs/common';
import { GetTicketsForDateHandler } from './handlers/get-tickets-for-date.handler';
import { ListAdminOffersHandler } from './handlers/list-admin-offers.handler';
import { ListLowestPricesHandler } from './handlers/list-lowest-prices.handler';
import { PriceOfferHandler } from './handlers/price-offer.handler';
import { QuoteCartHandler } from './handlers/quote-cart.handler';
import { SetMarkupHandler } from './handlers/set-markup.handler';
import { SuggestTicketsHandler } from './handlers/suggest-tickets.handler';
import { UpdateOfferHandler } from './handlers/update-offer.handler';
import { OfferCatalog } from './offer-catalog';
import { TicketsAdminController } from './tickets-admin.controller';
import { TicketsController } from './tickets.controller';

// Other modules reach this one only through the mediator: PriceOfferQuery (orders).
@Module({
  controllers: [TicketsController, TicketsAdminController],
  providers: [
    OfferCatalog,
    PriceOfferHandler,
    GetTicketsForDateHandler,
    ListLowestPricesHandler,
    SuggestTicketsHandler,
    QuoteCartHandler,
    ListAdminOffersHandler,
    UpdateOfferHandler,
    SetMarkupHandler,
  ],
})
export class TicketsModule {}
