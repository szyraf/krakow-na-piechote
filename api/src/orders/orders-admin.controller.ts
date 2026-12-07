import { Controller, Get, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/guards';
import { GetSalesSummaryHandler } from './handlers/get-sales-summary.handler';
import { ListAdminOrdersHandler } from './handlers/list-admin-orders.handler';

@Controller('admin')
@UseGuards(AdminGuard)
export class OrdersAdminController {
  constructor(
    private readonly getSalesSummary: GetSalesSummaryHandler,
    private readonly listAdminOrders: ListAdminOrdersHandler,
  ) {}

  @Get('summary')
  summary() {
    return this.getSalesSummary.execute();
  }

  @Get('orders')
  orders() {
    return this.listAdminOrders.execute();
  }
}
