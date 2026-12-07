import { Controller, Get, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '../common';
import { GetAttractionDetailHandler } from './handlers/get-attraction-detail.handler';
import { ListActiveAttractionsHandler } from './handlers/list-active-attractions.handler';
import { ListAttractionsHandler } from './handlers/list-attractions.handler';
import { ListCategoriesHandler } from './handlers/list-categories.handler';
import { ListEventsHandler } from './handlers/list-events.handler';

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
  constructor(
    private readonly listCategories: ListCategoriesHandler,
    private readonly listAttractions: ListAttractionsHandler,
    private readonly listActive: ListActiveAttractionsHandler,
    private readonly getDetail: GetAttractionDetailHandler,
    private readonly listEvents: ListEventsHandler,
  ) {}

  @Get('categories')
  categories() {
    return this.listCategories.execute();
  }

  @Get('attractions')
  list(@Query() query: unknown) {
    return this.listAttractions.execute(parse(filtersSchema, query));
  }

  // Declared before ':slug', otherwise "all" would be read as a slug.
  @Get('attractions/all')
  all() {
    return this.listActive.execute();
  }

  @Get('attractions/:slug')
  detail(@Param('slug') slug: string) {
    return this.getDetail.execute(slug);
  }

  @Get('events')
  events(@Query() query: unknown) {
    return this.listEvents.execute(parse(eventsSchema, query).attraction);
  }
}
