import { Injectable } from '@nestjs/common';
import { applyMarkup } from '../../common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import type { InsurancePlan } from '../insurance.contract';

/** `total` is filled in only when both the number of people and days are known. */
export class ListInsurancePlansQuery extends Request<InsurancePlan[]> {
  constructor(
    readonly people?: number,
    readonly days?: number,
  ) {
    super();
  }
}

@Injectable()
@Handles(ListInsurancePlansQuery)
export class ListInsurancePlansHandler implements RequestHandler<ListInsurancePlansQuery> {
  constructor(private readonly db: DatabaseService) {}

  execute({ people, days }: ListInsurancePlansQuery): InsurancePlan[] {
    const markup = this.db.data.settings.markupPercent;
    return this.db.data.insurancePlans.map(({ sourcePrice, ...plan }) => {
      const dayPrice = applyMarkup(sourcePrice, markup);
      const total = people && days ? dayPrice * days * (plan.perPerson ? people : 1) : null;
      return { ...plan, dayPrice, total };
    });
  }
}
