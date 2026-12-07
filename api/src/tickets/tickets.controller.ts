import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { parse, zDate, zSlug } from '../common';
import { Mediator } from '../mediator/mediator';
import { GetTicketsForDateQuery } from './handlers/get-tickets-for-date.handler';
import { ListLowestPricesQuery } from './handlers/list-lowest-prices.handler';
import { QuoteCartQuery } from './handlers/quote-cart.handler';
import { SuggestTicketsQuery } from './handlers/suggest-tickets.handler';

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
  constructor(private readonly mediator: Mediator) {}

  @Get()
  forDate(@Query() query: unknown) {
    const { attraction, date } = parse(forDateSchema, query);
    return this.mediator.send(new GetTicketsForDateQuery(attraction, date));
  }

  @Get('prices')
  prices() {
    return this.mediator.send(new ListLowestPricesQuery());
  }

  @Post('suggest')
  @HttpCode(200)
  suggest(@Body() body: unknown) {
    const { group, visits } = parse(suggestSchema, body);
    return this.mediator.send(new SuggestTicketsQuery(group, visits));
  }

  @Post('quote')
  @HttpCode(200)
  quote(@Body() body: unknown) {
    return this.mediator.send(new QuoteCartQuery(parse(quoteSchema, body).items));
  }
}
