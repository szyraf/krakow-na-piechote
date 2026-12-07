import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { toPublicOrder } from '../order-rows';
import type { Order } from '../orders.contract';

/** The user's orders, newest first. */
@Injectable()
export class ListOrdersHandler {
  constructor(private readonly db: DatabaseService) {}

  execute(userId: string): Order[] {
    return this.db.data.orders
      .filter((o) => o.userId === userId)
      .map(toPublicOrder)
      .reverse();
  }
}
