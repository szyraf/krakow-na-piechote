import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { parse, zDate, zSlug } from '../common';
import { GetTicketsForDateHandler } from './handlers/get-tickets-for-date.handler';
import { ListLowestPricesHandler } from './handlers/list-lowest-prices.handler';
import { QuoteCartHandler } from './handlers/quote-cart.handler';
import { SuggestTicketsHandler } from './handlers/suggest-tickets.handler';

const forDateSchema = z.object({ attraction: zSlug, date: zDate.optional() });
const suggestSchema = z.object({
  group: z.object({
    adults: z.number().int().min(0).max(20),
    childrenAges: z.array(z.number().int().min(0).max(17)).max(10),
  }),
  visits: z.array(z.object({ slug: zSlug, date: zDate })).max(60),
});
const quoteSchema = z.object({
  items: z.array(z.object({ offerId: z.string().min(1).max(100), visitDate: zDate })).min(1).max(30),
});

@Controller('tickets')
export class TicketsController {
  constructor(
    private readonly getForDate: GetTicketsForDateHandler,
    private readonly listLowestPrices: ListLowestPricesHandler,
    private readonly suggestTickets: SuggestTicketsHandler,
    private readonly quoteCart: QuoteCartHandler,
  ) {}

  @Get()
  forDate(@Query() query: unknown) {
    const { attraction, date } = parse(forDateSchema, query);
    return this.getForDate.execute(attraction, date);
  }

  @Get('prices')
  prices() {
    return this.listLowestPrices.execute();
  }

  @Post('suggest')
  @HttpCode(200)
  suggest(@Body() body: unknown) {
    const { group, visits } = parse(suggestSchema, body);
    return this.suggestTickets.execute(group, visits);
  }

  @Post('quote')
  @HttpCode(200)
  quote(@Body() body: unknown) {
    return this.quoteCart.execute(parse(quoteSchema, body).items);
  }
}
