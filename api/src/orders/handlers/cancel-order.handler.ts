import { ConflictException, Injectable } from '@nestjs/common';
import { today } from '../../common';
import { DatabaseService } from '../../database/database.service';
import { findOwnOrder, toPublicOrder } from '../order-rows';
import type { Order } from '../orders.contract';

/** A paid order can be cancelled up to the day before its first visit. Its tickets stop being valid. */
@Injectable()
export class CancelOrderHandler {
  constructor(private readonly db: DatabaseService) {}

  execute(userId: string, id: string): Order {
    const order = findOwnOrder(this.db, userId, id);
    if (order.status !== 'paid' || !order.cancellableUntil || today() > order.cancellableUntil)
      throw new ConflictException('Anulować można najpóźniej dzień przed wizytą');
    order.status = 'cancelled';
    order.cancellableUntil = null;
    this.db.save();
    return toPublicOrder(order);
  }
}
