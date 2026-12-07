import { BadRequestException, Injectable } from '@nestjs/common';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { FindAttractionQuery } from '../../attractions/handlers/find-attraction.handler';
import { addDays, hoursOn, isFreeOn, longDate, today } from '../../common';
import { DatabaseService } from '../../database/database.service';
import type { StoredOrder, StoredOrderLine } from '../../database/tables';
import { QuoteInsuranceQuery } from '../../insurance/handlers/quote-insurance.handler';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import type { IsoDate } from '../../shared.contract';
import { PriceOfferQuery } from '../../tickets/handlers/price-offer.handler';
import { toPublicOrder } from '../order-rows';
import type { Order, OrderItemInput, Ticket } from '../orders.contract';

type OrderInput = {
  clientOrderId: string;
  items: OrderItemInput[];
  payment: { method: 'blik'; code: string };
};

// Without letters and digits that people confuse when reading aloud (I, L, O, 0, 1).
const NUMBER_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const FAILING_CODE = '000000';
const MAX_DAYS_AHEAD = 365;

/** Prices come from the server at this moment and are copied into the order, so later price changes never touch it. */
export class PlaceOrderCommand extends Request<Order> {
  constructor(
    readonly userId: string,
    readonly input: OrderInput,
  ) {
    super();
  }
}

@Injectable()
@Handles(PlaceOrderCommand)
export class PlaceOrderHandler implements RequestHandler<PlaceOrderCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediator: Mediator,
  ) {}

  execute({ userId, input: { clientOrderId, items, payment } }: PlaceOrderCommand): Order {
    // A repeated request (double click, retry after a lost response) must not charge twice.
    const existing = this.db.data.orders.find((o) => o.userId === userId && o.clientOrderId === clientOrderId);
    if (existing) return toPublicOrder(existing);

    const lines = items.map((item) => this.toLine(item));
    const status = payment.code === FAILING_CODE ? 'failed' : 'paid';
    const paid = status === 'paid';
    const tickets: Ticket[] = paid
      ? lines.flatMap((line, lineIndex) =>
          line.type === 'ticket'
            ? Array.from({ length: line.qty }, () => ({
                code: randomBytes(9).toString('base64url'),
                lineIndex,
                title: line.title,
                visitDate: line.visitDate,
              }))
            : [],
        )
      : [];
    const firstDate = lines.map((l) => l.visitDate).sort()[0];
    const order: StoredOrder = {
      id: randomUUID(),
      userId,
      clientOrderId,
      number: this.newNumber(),
      createdAt: new Date().toISOString(),
      status,
      total: lines.reduce((sum, l) => sum + l.total, 0),
      lines,
      tickets,
      cancellableUntil: paid ? addDays(firstDate, -1) : null,
    };
    this.db.data.orders.push(order);
    this.db.save();
    return toPublicOrder(order);
  }

  private toLine(item: OrderItemInput): StoredOrderLine & { visitDate: IsoDate } {
    if (item.type === 'insurance') {
      const quote = this.mediator.send(new QuoteInsuranceQuery(item.planId, item.people, item.days));
      if (!quote) throw new BadRequestException('Ten plan ubezpieczenia nie jest już dostępny.');
      this.checkDate(item.startDate, 'Datę początku ubezpieczenia');
      return {
        type: 'insurance',
        title: `Ubezpieczenie ${quote.name}`,
        details: `${item.people} os., ${item.days} ${item.days === 1 ? 'dzień' : 'dni'}, od ${longDate(item.startDate)}`,
        attractionSlug: null,
        visitDate: item.startDate,
        qty: 1,
        unitPrice: quote.total,
        unitCost: quote.cost,
        total: quote.total,
        conditions: `Obejmuje: ${quote.coverage.join(', ')}`,
      };
    }

    const offer = this.mediator.send(new PriceOfferQuery(item.offerId));
    if (!offer?.active) throw new BadRequestException('Oferta nie jest już dostępna.');
    const attraction = this.mediator.send(new FindAttractionQuery(offer.attractionSlug));
    if (attraction?.status !== 'active') throw new BadRequestException('Atrakcja nie jest obecnie w ofercie.');
    this.checkDate(item.visitDate, 'Datę wizyty');
    if (hoursOn(attraction.hours, item.visitDate) === 'closed')
      throw new BadRequestException('W tym dniu atrakcja jest nieczynna');
    if (isFreeOn(attraction.freeDays, item.visitDate))
      throw new BadRequestException('W tym dniu wstęp jest bezpłatny, bilet nie jest potrzebny');
    return {
      type: 'ticket',
      title: offer.title,
      details: `${item.qty} szt., wizyta ${longDate(item.visitDate)}`,
      attractionSlug: attraction.slug,
      visitDate: item.visitDate,
      qty: item.qty,
      unitPrice: offer.price,
      unitCost: offer.cost,
      total: offer.price * item.qty,
      conditions: offer.conditions,
    };
  }

  private checkDate(date: IsoDate, what: string): void {
    const first = today();
    if (date < first || date > addDays(first, MAX_DAYS_AHEAD))
      throw new BadRequestException(`${what} wybierz od dziś do ${MAX_DAYS_AHEAD} dni naprzód.`);
  }

  private newNumber(): string {
    for (;;) {
      const suffix = Array.from({ length: 5 }, () => NUMBER_ALPHABET[randomInt(NUMBER_ALPHABET.length)]).join('');
      const number = `KRK-${suffix}`;
      if (!this.db.data.orders.some((o) => o.number === number)) return number;
    }
  }
}
