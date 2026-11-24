import { Controller, Get, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '../common';
import { AttractionsService } from './attractions.service';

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
  constructor(private readonly attractions: AttractionsService) {}

  @Get('categories')
  categories() {
    return this.attractions.categories();
  }

  @Get('attractions')
  list(@Query() query: unknown) {
    return this.attractions.list(parse(filtersSchema, query));
  }

  // Declared before ':slug', otherwise "all" would be read as a slug.
  @Get('attractions/all')
  all() {
    return this.attractions.allActive();
  }

  @Get('attractions/:slug')
  detail(@Param('slug') slug: string) {
    return this.attractions.detail(slug);
  }

  @Get('events')
  events(@Query() query: unknown) {
    return this.attractions.events(parse(eventsSchema, query).attraction);
  }
}
