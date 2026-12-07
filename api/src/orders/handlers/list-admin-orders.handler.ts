import { Injectable } from '@nestjs/common';
import { GetUserNameQuery } from '../../auth/handlers/get-user-name.handler';
import { DatabaseService } from '../../database/database.service';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import { costOf, toPublicOrder } from '../order-rows';
import type { AdminOrder } from '../orders.contract';

/** Every order, newest first. Cost and profit are zero for orders that were not paid or were cancelled. */
export class ListAdminOrdersQuery extends Request<AdminOrder[]> {}

@Injectable()
@Handles(ListAdminOrdersQuery)
export class ListAdminOrdersHandler implements RequestHandler<ListAdminOrdersQuery> {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediator: Mediator,
  ) {}

  execute(): AdminOrder[] {
    return this.db.data.orders
      .map((o) => {
        const cost = o.status === 'paid' ? costOf(o) : 0;
        return {
          ...toPublicOrder(o),
          userName: this.mediator.send(new GetUserNameQuery(o.userId)),
          cost,
          profit: o.status === 'paid' ? o.total - cost : 0,
        };
      })
      .reverse();
  }
}
