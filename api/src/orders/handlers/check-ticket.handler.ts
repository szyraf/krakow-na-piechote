import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import type { TicketCheck } from '../orders.contract';

/** Public: the QR code on a ticket leads here. */
export class CheckTicketQuery extends Request<TicketCheck> {
  constructor(readonly code: string) {
    super();
  }
}

@Injectable()
@Handles(CheckTicketQuery)
export class CheckTicketHandler implements RequestHandler<CheckTicketQuery> {
  constructor(private readonly db: DatabaseService) {}

  execute({ code }: CheckTicketQuery): TicketCheck {
    for (const order of this.db.data.orders) {
      const ticket = order.tickets.find((t) => t.code === code);
      if (ticket)
        return { valid: order.status === 'paid', title: ticket.title, visitDate: ticket.visitDate, status: order.status };
    }
    throw new NotFoundException('Nie znaleziono biletu o tym kodzie.');
  }
}
