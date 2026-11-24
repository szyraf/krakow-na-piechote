import { Body, Controller, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AttractionsService } from '../attractions/attractions.service';
import { AdminGuard } from '../auth/auth.service';
import { parse } from '../common';
import { TicketsService } from '../tickets/tickets.service';
import { AdminService } from './admin.service';

const MARKUP_RANGE = 'Marża musi być liczbą całkowitą od 0 do 200.';
const settingsSchema = z.object({
  markupPercent: z.number().int(MARKUP_RANGE).min(0, MARKUP_RANGE).max(200, MARKUP_RANGE),
});
const attractionSchema = z.object({
  status: z.enum(['active', 'closed', 'archived', 'draft']).optional(),
  category: z.enum(['zabytki', 'koscioly', 'muzea', 'parki-i-widoki', 'place-i-dzielnice']).optional(),
});
const offerSchema = z.object({
  sourcePrice: z
    .number()
    .int('Cena musi być podana w pełnych groszach.')
    .min(0, 'Cena nie może być ujemna.')
    .max(1_000_000, 'Cena jest za wysoka.')
    .optional(),
  active: z.boolean().optional(),
});
const importSchema = z.object({
  title: z.string().trim().min(1, 'Podaj tytuł artykułu.').max(120, 'Tytuł może mieć najwyżej 120 znaków.'),
});

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly attractions: AttractionsService,
    private readonly tickets: TicketsService,
  ) {}

  @Get('summary')
  summary() {
    return this.admin.summary();
  }

  @Get('orders')
  orders() {
    return this.admin.orders();
  }

  @Patch('settings')
  settings(@Body() body: unknown) {
    return this.tickets.setMarkup(parse(settingsSchema, body).markupPercent);
  }

  @Get('attractions')
  allAttractions() {
    return this.attractions.everything();
  }

  @Patch('attractions/:slug')
  updateAttraction(@Param('slug') slug: string, @Body() body: unknown) {
    return this.attractions.update(slug, parse(attractionSchema, body));
  }

  @Get('offers')
  offers() {
    return this.tickets.adminOffers();
  }

  @Patch('offers/:id')
  updateOffer(@Param('id') id: string, @Body() body: unknown) {
    return this.tickets.updateOffer(id, parse(offerSchema, body));
  }

  @Post('import/wikipedia')
  @HttpCode(200)
  importWikipedia(@Body() body: unknown) {
    return this.admin.importWikipedia(parse(importSchema, body).title);
  }

  @Post('reset')
  @HttpCode(204)
  reset() {
    this.admin.reset();
  }
}
