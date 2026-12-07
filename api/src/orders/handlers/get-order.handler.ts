import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { findOwnOrder, toPublicOrder } from '../order-rows';
import type { Order } from '../orders.contract';

@Injectable()
export class GetOrderHandler {
  constructor(private readonly db: DatabaseService) {}

  execute(userId: string, id: string): Order {
    return toPublicOrder(findOwnOrder(this.db, userId, id));
  }
}
