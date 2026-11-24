import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { AttractionsService } from '../attractions/attractions.service';
import { addDays, hoursOn, isFreeOn, longDate, today } from '../common';
import type { IsoDate, Order, OrderItemInput, Ticket, TicketCheck } from '../contract';
import { DatabaseService } from '../database/database.service';
import type { StoredOrder, StoredOrderLine } from '../database/tables';
import { InsuranceService } from '../insurance/insurance.service';
import { TicketsService } from '../tickets/tickets.service';

export type OrderInput = {
  clientOrderId: string;
  items: OrderItemInput[];
  payment: { method: 'blik'; code: string };
};

// Without letters and digits that people confuse when reading aloud (I, L, O, 0, 1).
const NUMBER_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const FAILING_CODE = '000000';
const MAX_DAYS_AHEAD = 365;

@Injectable()
export class OrdersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly attractions: AttractionsService,
    private readonly tickets: TicketsService,
    private readonly insurance: InsuranceService,
  ) {}

  /** Every order as stored, with costs. For the admin report only. */
  all(): StoredOrder[] {
    return this.db.data.orders;
  }

  /** Drops what a customer must not see: the owner, the idempotency key and our cost. */
  toPublic({ userId: _userId, clientOrderId: _clientOrderId, lines, ...order }: StoredOrder): Order {
    return { ...order, lines: lines.map(({ unitCost: _unitCost, ...line }) => line) };
  }

  /** Prices come from the server at this moment and are copied into the order, so later price changes never touch it. */
  create(userId: string, { clientOrderId, items, payment }: OrderInput): Order {
    // A repeated request (double click, retry after a lost response) must not charge twice.
    const existing = this.db.data.orders.find((o) => o.userId === userId && o.clientOrderId === clientOrderId);
    if (existing) return this.toPublic(existing);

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
    return this.toPublic(order);
  }

  /** Newest first. */
  list(userId: string): Order[] {
    return this.db.data.orders
      .filter((o) => o.userId === userId)
      .map((o) => this.toPublic(o))
      .reverse();
  }

  get(userId: string, id: string): Order {
    return this.toPublic(this.own(userId, id));
  }

  cancel(userId: string, id: string): Order {
    const order = this.own(userId, id);
    if (order.status !== 'paid' || !order.cancellableUntil || today() > order.cancellableUntil)
      throw new ConflictException('Anulować można najpóźniej dzień przed wizytą');
    order.status = 'cancelled';
    order.cancellableUntil = null;
    this.db.save();
    return this.toPublic(order);
  }

  checkTicket(code: string): TicketCheck {
    for (const order of this.db.data.orders) {
      const ticket = order.tickets.find((t) => t.code === code);
      if (ticket)
        return { valid: order.status === 'paid', title: ticket.title, visitDate: ticket.visitDate, status: order.status };
    }
    throw new NotFoundException('Nie znaleziono biletu o tym kodzie.');
  }

  /** Someone else's order looks exactly like a missing one. */
  private own(userId: string, id: string): StoredOrder {
    const order = this.db.data.orders.find((o) => o.id === id && o.userId === userId);
    if (!order) throw new NotFoundException('Nie znaleziono takiego zamówienia.');
    return order;
  }

  private toLine(item: OrderItemInput): StoredOrderLine & { visitDate: IsoDate } {
    if (item.type === 'insurance') {
      const plan = this.insurance.find(item.planId);
      if (!plan) throw new BadRequestException('Ten plan ubezpieczenia nie jest już dostępny.');
      this.checkDate(item.startDate, 'Datę początku ubezpieczenia');
      const { total, cost } = this.insurance.quote(plan.id, item.people, item.days);
      return {
        type: 'insurance',
        title: `Ubezpieczenie ${plan.name}`,
        details: `${item.people} os., ${item.days} ${item.days === 1 ? 'dzień' : 'dni'}, od ${longDate(item.startDate)}`,
        attractionSlug: null,
        visitDate: item.startDate,
        qty: 1,
        unitPrice: total,
        unitCost: cost,
        total,
        conditions: `Obejmuje: ${plan.coverage.join(', ')}`,
      };
    }

    const offer = this.tickets.findOffer(item.offerId);
    if (!offer?.active) throw new BadRequestException('Oferta nie jest już dostępna.');
    const attraction = this.attractions.find(offer.attractionSlug);
    if (attraction?.status !== 'active') throw new BadRequestException('Atrakcja nie jest obecnie w ofercie.');
    this.checkDate(item.visitDate, 'Datę wizyty');
    if (hoursOn(attraction.hours, item.visitDate) === 'closed')
      throw new BadRequestException('W tym dniu atrakcja jest nieczynna');
    if (isFreeOn(attraction.freeDays, item.visitDate))
      throw new BadRequestException('W tym dniu wstęp jest bezpłatny, bilet nie jest potrzebny');
    const unitPrice = this.tickets.priceOf(offer);
    return {
      type: 'ticket',
      title: this.tickets.titleOf(offer),
      details: `${item.qty} szt., wizyta ${longDate(item.visitDate)}`,
      attractionSlug: attraction.slug,
      visitDate: item.visitDate,
      qty: item.qty,
      unitPrice,
      unitCost: offer.sourcePrice,
      total: unitPrice * item.qty,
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
