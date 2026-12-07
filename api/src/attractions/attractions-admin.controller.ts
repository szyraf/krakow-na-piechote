import { Body, Controller, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AdminGuard } from '../auth/guards';
import { parse } from '../common';
import { ImportFromWikipediaHandler } from './handlers/import-from-wikipedia.handler';
import { ListAllAttractionsHandler } from './handlers/list-all-attractions.handler';
import { UpdateAttractionHandler } from './handlers/update-attraction.handler';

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
  constructor(
    private readonly listAll: ListAllAttractionsHandler,
    private readonly updateAttraction: UpdateAttractionHandler,
    private readonly importFromWikipedia: ImportFromWikipediaHandler,
  ) {}

  @Get('attractions')
  all() {
    return this.listAll.execute();
  }

  @Patch('attractions/:slug')
  update(@Param('slug') slug: string, @Body() body: unknown) {
    return this.updateAttraction.execute(slug, parse(attractionSchema, body));
  }

  @Post('import/wikipedia')
  @HttpCode(200)
  importWikipedia(@Body() body: unknown) {
    return this.importFromWikipedia.execute(parse(importSchema, body).title);
  }
}
