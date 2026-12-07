import { NotFoundException } from '@nestjs/common';
import type { DatabaseService } from '../database/database.service';
import type { StoredOrder } from '../database/tables';
import type { Money } from '../shared.contract';
import type { Order } from './orders.contract';

/** Drops what a customer must not see: the owner, the idempotency key and our cost. */
export function toPublicOrder({ userId: _userId, clientOrderId: _clientOrderId, lines, ...order }: StoredOrder): Order {
  return { ...order, lines: lines.map(({ unitCost: _unitCost, ...line }) => line) };
}

/** What we paid the attractions and the insurer for the whole order. */
export const costOf = (order: StoredOrder): Money => order.lines.reduce((sum, l) => sum + l.unitCost * l.qty, 0);

/** Someone else's order looks exactly like a missing one. */
export function findOwnOrder(db: DatabaseService, userId: string, id: string): StoredOrder {
  const order = db.data.orders.find((o) => o.id === id && o.userId === userId);
  if (!order) throw new NotFoundException('Nie znaleziono takiego zamówienia.');
  return order;
}
