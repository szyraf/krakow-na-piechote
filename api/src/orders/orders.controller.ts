import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../auth/auth.contract';
import { AuthGuard, CurrentUser } from '../auth/guards';
import { parse, zDate } from '../common';
import { Mediator } from '../mediator/mediator';
import { CancelOrderCommand } from './handlers/cancel-order.handler';
import { CheckTicketQuery } from './handlers/check-ticket.handler';
import { GetOrderQuery } from './handlers/get-order.handler';
import { ListOrdersQuery } from './handlers/list-orders.handler';
import { PlaceOrderCommand } from './handlers/place-order.handler';

const ticketItem = z.object({
  type: z.literal('ticket'),
  offerId: z.string().min(1).max(100),
  qty: z.number().int().min(1).max(20),
  visitDate: zDate,
});
const insuranceItem = z.object({
  type: z.literal('insurance'),
  planId: z.enum(['basic', 'extended', 'family']),
  people: z.number().int().min(1).max(20),
  days: z.number().int().min(1).max(30),
  startDate: zDate,
});
const orderSchema = z.object({
  clientOrderId: z.string().regex(/^[A-Za-z0-9-]{8,64}$/, 'Nieprawidłowy identyfikator zamówienia.'),
  items: z
    .array(z.union([ticketItem, insuranceItem]))
    .min(1, 'Koszyk jest pusty.')
    .max(30, 'Zamówienie może mieć najwyżej 30 pozycji.'),
  payment: z.object({
    method: z.literal('blik'),
    code: z.string().regex(/^\d{6}$/, 'Kod płatności musi mieć 6 cyfr.'),
  }),
});

@Controller('orders')
export class OrdersController {
  constructor(private readonly mediator: Mediator) {}

  @Post()
  @UseGuards(AuthGuard)
  create(@CurrentUser() user: User, @Body() body: unknown) {
    return this.mediator.send(new PlaceOrderCommand(user.id, parse(orderSchema, body)));
  }

  @Get()
  @UseGuards(AuthGuard)
  list(@CurrentUser() user: User) {
    return this.mediator.send(new ListOrdersQuery(user.id));
  }

  // Public (the QR code on a ticket leads here) and declared before ':id', otherwise "ticket" would be read as an id.
  @Get('ticket/:code')
  checkTicket(@Param('code') code: string) {
    return this.mediator.send(new CheckTicketQuery(code));
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  get(@CurrentUser() user: User, @Param('id') id: string) {
    return this.mediator.send(new GetOrderQuery(user.id, id));
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  cancel(@CurrentUser() user: User, @Param('id') id: string) {
    return this.mediator.send(new CancelOrderCommand(user.id, id));
  }
}
