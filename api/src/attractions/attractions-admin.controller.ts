import { Body, Controller, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AdminGuard } from '../auth/guards';
import { parse } from '../common';
import { Mediator } from '../mediator/mediator';
import { ImportFromWikipediaCommand } from './handlers/import-from-wikipedia.handler';
import { ListAllAttractionsQuery } from './handlers/list-all-attractions.handler';
import { UpdateAttractionCommand } from './handlers/update-attraction.handler';

const attractionSchema = z.object({
  status: z.enum(['active', 'closed', 'archived', 'draft']).optional(),
  category: z.enum(['zabytki', 'koscioly', 'muzea', 'parki-i-widoki', 'place-i-dzielnice']).optional(),
});
const importSchema = z.object({
  title: z.string().trim().min(1, 'Podaj tytuł artykułu.').max(120, 'Tytuł może mieć najwyżej 120 znaków.'),
});

@Controller('admin')
@UseGuards(AdminGuard)
export class AttractionsAdminController {
  constructor(private readonly mediator: Mediator) {}

  @Get('attractions')
  all() {
    return this.mediator.send(new ListAllAttractionsQuery());
  }

  @Patch('attractions/:slug')
  update(@Param('slug') slug: string, @Body() body: unknown) {
    return this.mediator.send(new UpdateAttractionCommand(slug, parse(attractionSchema, body)));
  }

  @Post('import/wikipedia')
  @HttpCode(200)
  importWikipedia(@Body() body: unknown) {
    return this.mediator.send(new ImportFromWikipediaCommand(parse(importSchema, body).title));
  }
}
