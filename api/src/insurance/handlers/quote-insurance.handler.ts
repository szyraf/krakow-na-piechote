import { Injectable } from '@nestjs/common';
import { applyMarkup } from '../../common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import type { Money } from '../../shared.contract';
import type { InsurancePlan } from '../insurance.contract';

type InsuranceQuote = Pick<InsurancePlan, 'id' | 'name' | 'coverage'> & { total: Money; cost: Money };

/**
 * Price and our cost of one policy, or null for an unknown plan.
 * A flat-price plan costs the same for any group size.
 */
export class QuoteInsuranceQuery extends Request<InsuranceQuote | null> {
  constructor(
    readonly planId: string,
    readonly people: number,
    readonly days: number,
  ) {
    super();
  }
}

@Injectable()
@Handles(QuoteInsuranceQuery)
export class QuoteInsuranceHandler implements RequestHandler<QuoteInsuranceQuery> {
  constructor(private readonly db: DatabaseService) {}

  execute({ planId, people, days }: QuoteInsuranceQuery): InsuranceQuote | null {
    const plan = this.db.data.insurancePlans.find((p) => p.id === planId);
    if (!plan) return null;
    const units = days * (plan.perPerson ? people : 1);
    const dayPrice = applyMarkup(plan.sourcePrice, this.db.data.settings.markupPercent);
    return { id: plan.id, name: plan.name, coverage: plan.coverage, total: dayPrice * units, cost: plan.sourcePrice * units };
  }
}
