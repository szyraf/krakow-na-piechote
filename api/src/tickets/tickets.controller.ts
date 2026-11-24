import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { parse, zDate, zSlug } from '../common';
import { TicketsService } from './tickets.service';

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
  constructor(private readonly tickets: TicketsService) {}

  @Get()
  forDate(@Query() query: unknown) {
    const { attraction, date } = parse(forDateSchema, query);
    return this.tickets.forDate(attraction, date);
  }

  @Get('prices')
  prices() {
    return this.tickets.prices();
  }

  @Post('suggest')
  @HttpCode(200)
  suggest(@Body() body: unknown) {
    const { group, visits } = parse(suggestSchema, body);
    return this.tickets.suggest(group, visits);
  }

  @Post('quote')
  @HttpCode(200)
  quote(@Body() body: unknown) {
    return this.tickets.quote(parse(quoteSchema, body).items);
  }
}
