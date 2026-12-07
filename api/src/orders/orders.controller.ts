import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../auth/auth.contract';
import { AuthGuard, CurrentUser } from '../auth/guards';
import { parse, zDate } from '../common';
import { CancelOrderHandler } from './handlers/cancel-order.handler';
import { CheckTicketHandler } from './handlers/check-ticket.handler';
import { GetOrderHandler } from './handlers/get-order.handler';
import { ListOrdersHandler } from './handlers/list-orders.handler';
import { PlaceOrderHandler } from './handlers/place-order.handler';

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
  constructor(
    private readonly placeOrder: PlaceOrderHandler,
    private readonly listOrders: ListOrdersHandler,
    private readonly getOrder: GetOrderHandler,
    private readonly cancelOrder: CancelOrderHandler,
    private readonly checkTicketCode: CheckTicketHandler,
  ) {}

  @Post()
  @UseGuards(AuthGuard)
  create(@CurrentUser() user: User, @Body() body: unknown) {
    return this.placeOrder.execute(user.id, parse(orderSchema, body));
  }

  @Get()
  @UseGuards(AuthGuard)
  list(@CurrentUser() user: User) {
    return this.listOrders.execute(user.id);
  }

  // Public (the QR code on a ticket leads here) and declared before ':id', otherwise "ticket" would be read as an id.
  @Get('ticket/:code')
  checkTicket(@Param('code') code: string) {
    return this.checkTicketCode.execute(code);
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  get(@CurrentUser() user: User, @Param('id') id: string) {
    return this.getOrder.execute(user.id, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  cancel(@CurrentUser() user: User, @Param('id') id: string) {
    return this.cancelOrder.execute(user.id, id);
  }
}
