import { Module } from '@nestjs/common';
import { AttractionsModule } from '../attractions/attractions.module';
import { AuthModule } from '../auth/auth.module';
import { GetTicketsForDateHandler } from './handlers/get-tickets-for-date.handler';
import { ListAdminOffersHandler } from './handlers/list-admin-offers.handler';
import { ListLowestPricesHandler } from './handlers/list-lowest-prices.handler';
import { QuoteCartHandler } from './handlers/quote-cart.handler';
import { SetMarkupHandler } from './handlers/set-markup.handler';
import { SuggestTicketsHandler } from './handlers/suggest-tickets.handler';
import { UpdateOfferHandler } from './handlers/update-offer.handler';
import { OfferCatalog } from './offer-catalog';
import { TicketsAdminController } from './tickets-admin.controller';
import { TicketsController } from './tickets.controller';

@Module({
  imports: [AuthModule, AttractionsModule],
  controllers: [TicketsController, TicketsAdminController],
  providers: [
    OfferCatalog,
    GetTicketsForDateHandler,
    ListLowestPricesHandler,
    SuggestTicketsHandler,
    QuoteCartHandler,
    ListAdminOffersHandler,
    UpdateOfferHandler,
    SetMarkupHandler,
  ],
  exports: [OfferCatalog],
})
export class TicketsModule {}
