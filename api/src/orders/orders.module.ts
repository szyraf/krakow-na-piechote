import { Module } from '@nestjs/common';
import { AttractionsModule } from '../attractions/attractions.module';
import { AuthModule } from '../auth/auth.module';
import { InsuranceModule } from '../insurance/insurance.module';
import { TicketsModule } from '../tickets/tickets.module';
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
  imports: [AuthModule, AttractionsModule, TicketsModule, InsuranceModule],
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
