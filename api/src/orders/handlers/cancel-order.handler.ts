import { ConflictException, Injectable } from '@nestjs/common';
import { today } from '../../common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { findOwnOrder, toPublicOrder } from '../order-rows';
import type { Order } from '../orders.contract';

/** A paid order can be cancelled up to the day before its first visit. Its tickets stop being valid. */
export class CancelOrderCommand extends Request<Order> {
  constructor(
    readonly userId: string,
    readonly id: string,
  ) {
    super();
  }
}

@Injectable()
@Handles(CancelOrderCommand)
export class CancelOrderHandler implements RequestHandler<CancelOrderCommand> {
  constructor(private readonly db: DatabaseService) {}

  execute({ userId, id }: CancelOrderCommand): Order {
    const order = findOwnOrder(this.db, userId, id);
    if (order.status !== 'paid' || !order.cancellableUntil || today() > order.cancellableUntil)
      throw new ConflictException('Anulować można najpóźniej dzień przed wizytą');
    order.status = 'cancelled';
    order.cancellableUntil = null;
    this.db.save();
    return toPublicOrder(order);
  }
}
