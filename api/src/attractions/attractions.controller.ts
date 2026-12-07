import { Controller, Get, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '../common';
import { Mediator } from '../mediator/mediator';
import { GetAttractionDetailQuery } from './handlers/get-attraction-detail.handler';
import { ListActiveAttractionsQuery } from './handlers/list-active-attractions.handler';
import { ListAttractionsQuery } from './handlers/list-attractions.handler';
import { ListCategoriesQuery } from './handlers/list-categories.handler';
import { ListEventsQuery } from './handlers/list-events.handler';

const flag = z.string().max(5).optional();
const filtersSchema = z.object({
  q: z.string().max(80, 'Szukany tekst jest za długi.').optional(),
  category: z.string().max(40).optional(),
  kids: flag,
  wheelchair: flag,
  indoor: flag,
  free: flag,
});
const eventsSchema = z.object({ attraction: z.string().max(80).optional() });

@Controller()
export class AttractionsController {
  constructor(private readonly mediator: Mediator) {}

  @Get('categories')
  categories() {
    return this.mediator.send(new ListCategoriesQuery());
  }

  @Get('attractions')
  list(@Query() query: unknown) {
    return this.mediator.send(new ListAttractionsQuery(parse(filtersSchema, query)));
  }

  // Declared before ':slug', otherwise "all" would be read as a slug.
  @Get('attractions/all')
  all() {
    return this.mediator.send(new ListActiveAttractionsQuery());
  }

  @Get('attractions/:slug')
  detail(@Param('slug') slug: string) {
    return this.mediator.send(new GetAttractionDetailQuery(slug));
  }

  @Get('events')
  events(@Query() query: unknown) {
    return this.mediator.send(new ListEventsQuery(parse(eventsSchema, query).attraction));
  }
}
