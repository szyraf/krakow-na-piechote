import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { toPublicOrder } from '../order-rows';
import type { Order } from '../orders.contract';

/** The user's orders, newest first. */
export class ListOrdersQuery extends Request<Order[]> {
  constructor(readonly userId: string) {
    super();
  }
}

@Injectable()
@Handles(ListOrdersQuery)
export class ListOrdersHandler implements RequestHandler<ListOrdersQuery> {
  constructor(private readonly db: DatabaseService) {}

  execute({ userId }: ListOrdersQuery): Order[] {
    return this.db.data.orders
      .filter((o) => o.userId === userId)
      .map(toPublicOrder)
      .reverse();
  }
}
