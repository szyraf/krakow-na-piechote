import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AdminGuard } from '../auth/guards';
import { parse } from '../common';
import { Mediator } from '../mediator/mediator';
import { ListAdminOffersQuery } from './handlers/list-admin-offers.handler';
import { SetMarkupCommand } from './handlers/set-markup.handler';
import { UpdateOfferCommand } from './handlers/update-offer.handler';

const MARKUP_RANGE = 'Marża musi być liczbą całkowitą od 0 do 200.';
const settingsSchema = z.object({
  markupPercent: z.number().int(MARKUP_RANGE).min(0, MARKUP_RANGE).max(200, MARKUP_RANGE),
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

@Controller('admin')
@UseGuards(AdminGuard)
export class TicketsAdminController {
  constructor(private readonly mediator: Mediator) {}

  @Patch('settings')
  settings(@Body() body: unknown) {
    return this.mediator.send(new SetMarkupCommand(parse(settingsSchema, body).markupPercent));
  }

  @Get('offers')
  offers() {
    return this.mediator.send(new ListAdminOffersQuery());
  }

  @Patch('offers/:id')
  update(@Param('id') id: string, @Body() body: unknown) {
    return this.mediator.send(new UpdateOfferCommand(id, parse(offerSchema, body)));
  }
}
