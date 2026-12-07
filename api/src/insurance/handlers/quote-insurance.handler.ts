import { Injectable } from '@nestjs/common';
import { applyMarkup } from '../../common';
import { DatabaseService } from '../../database/database.service';
import type { Money } from '../../shared.contract';
import type { InsurancePlan } from '../insurance.contract';

type InsuranceQuote = Pick<InsurancePlan, 'id' | 'name' | 'coverage'> & { total: Money; cost: Money };

/**
 * Price and our cost of one policy, or null for an unknown plan.
 * A flat-price plan costs the same for any group size.
 */
@Injectable()
export class QuoteInsuranceHandler {
  constructor(private readonly db: DatabaseService) {}

  execute(planId: string, people: number, days: number): InsuranceQuote | null {
    const plan = this.db.data.insurancePlans.find((p) => p.id === planId);
    if (!plan) return null;
    const units = days * (plan.perPerson ? people : 1);
    const dayPrice = applyMarkup(plan.sourcePrice, this.db.data.settings.markupPercent);
    return { id: plan.id, name: plan.name, coverage: plan.coverage, total: dayPrice * units, cost: plan.sourcePrice * units };
  }
}
