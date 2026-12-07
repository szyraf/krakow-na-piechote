import { Controller, Get, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../auth/guards';
import { Mediator } from '../mediator/mediator';
import { GetSalesSummaryQuery } from './handlers/get-sales-summary.handler';
import { ListAdminOrdersQuery } from './handlers/list-admin-orders.handler';

@Controller('admin')
@UseGuards(AdminGuard)
export class OrdersAdminController {
  constructor(private readonly mediator: Mediator) {}

  @Get('summary')
  summary() {
    return this.mediator.send(new GetSalesSummaryQuery());
  }

  @Get('orders')
  orders() {
    return this.mediator.send(new ListAdminOrdersQuery());
  }
}
