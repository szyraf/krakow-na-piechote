import { Module } from '@nestjs/common';
import { CancelOrderHandler } from './handlers/cancel-order.handler';
import { CheckTicketHandler } from './handlers/check-ticket.handler';
import { GetOrderHandler } from './handlers/get-order.handler';
import { GetSalesSummaryHandler } from './handlers/get-sales-summary.handler';
import { ListAdminOrdersHandler } from './handlers/list-admin-orders.handler';
import { ListOrdersHandler } from './handlers/list-orders.handler';
import { PlaceOrderHandler } from './handlers/place-order.handler';
import { OrdersAdminController } from './orders-admin.controller';
import { OrdersController } from './orders.controller';

@Module({
  controllers: [OrdersController, OrdersAdminController],
  providers: [
    PlaceOrderHandler,
    ListOrdersHandler,
    GetOrderHandler,
    CancelOrderHandler,
    CheckTicketHandler,
    GetSalesSummaryHandler,
    ListAdminOrdersHandler,
  ],
})
export class OrdersModule {}
