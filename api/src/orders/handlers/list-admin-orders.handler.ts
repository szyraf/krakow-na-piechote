import { Injectable } from '@nestjs/common';
import { GetUserNameHandler } from '../../auth/handlers/get-user-name.handler';
import { DatabaseService } from '../../database/database.service';
import { costOf, toPublicOrder } from '../order-rows';
import type { AdminOrder } from '../orders.contract';

/** Every order, newest first. Cost and profit are zero for orders that were not paid or were cancelled. */
@Injectable()
export class ListAdminOrdersHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly getUserName: GetUserNameHandler,
  ) {}

  execute(): AdminOrder[] {
    return this.db.data.orders
      .map((o) => {
        const cost = o.status === 'paid' ? costOf(o) : 0;
        return {
          ...toPublicOrder(o),
          userName: this.getUserName.execute(o.userId),
          cost,
          profit: o.status === 'paid' ? o.total - cost : 0,
        };
      })
      .reverse();
  }
}
