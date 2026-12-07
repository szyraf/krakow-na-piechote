import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { findOwnOrder, toPublicOrder } from '../order-rows';
import type { Order } from '../orders.contract';

export class GetOrderQuery extends Request<Order> {
  constructor(
    readonly userId: string,
    readonly id: string,
  ) {
    super();
  }
}

@Injectable()
@Handles(GetOrderQuery)
export class GetOrderHandler implements RequestHandler<GetOrderQuery> {
  constructor(private readonly db: DatabaseService) {}

  execute({ userId, id }: GetOrderQuery): Order {
    return toPublicOrder(findOwnOrder(this.db, userId, id));
  }
}
