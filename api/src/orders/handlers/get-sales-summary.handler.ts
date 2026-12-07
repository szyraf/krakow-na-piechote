import { Injectable } from '@nestjs/common';
import { FindAttractionQuery } from '../../attractions/handlers/find-attraction.handler';
import { DatabaseService } from '../../database/database.service';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import { costOf } from '../order-rows';
import type { AdminSummary } from '../orders.contract';

const INSURANCE_ROW = 'Ubezpieczenia';

/** Sales result. Only paid orders count: a failed or cancelled order brought no money. */
export class GetSalesSummaryQuery extends Request<AdminSummary> {}

@Injectable()
@Handles(GetSalesSummaryQuery)
export class GetSalesSummaryHandler implements RequestHandler<GetSalesSummaryQuery> {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediator: Mediator,
  ) {}

  execute(): AdminSummary {
    const all = this.db.data.orders;
    const paid = all.filter((o) => o.status === 'paid');
    const rows = new Map<string, AdminSummary['byAttraction'][number]>();
    for (const line of paid.flatMap((o) => o.lines)) {
      const name = line.attractionSlug
        ? (this.mediator.send(new FindAttractionQuery(line.attractionSlug))?.name ?? line.attractionSlug)
        : INSURANCE_ROW;
      const row = rows.get(name) ?? { name, tickets: 0, revenue: 0, profit: 0 };
      row.tickets += line.qty;
      row.revenue += line.total;
      row.profit += line.total - line.unitCost * line.qty;
      rows.set(name, row);
    }
    const revenue = paid.reduce((sum, o) => sum + o.total, 0);
    const cost = paid.reduce((sum, o) => sum + costOf(o), 0);
    return {
      paidOrders: paid.length,
      cancelledOrders: all.filter((o) => o.status === 'cancelled').length,
      failedOrders: all.filter((o) => o.status === 'failed').length,
      revenue,
      cost,
      profit: revenue - cost,
      markupPercent: this.db.data.settings.markupPercent,
      byAttraction: [...rows.values()].sort((a, b) => b.revenue - a.revenue),
    };
  }
}
