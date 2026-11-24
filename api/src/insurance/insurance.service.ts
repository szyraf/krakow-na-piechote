import { Injectable, NotFoundException } from '@nestjs/common';
import { applyMarkup } from '../common';
import type { InsurancePlan, Money } from '../contract';
import { DatabaseService } from '../database/database.service';
import type { StoredInsurancePlan } from '../database/tables';

@Injectable()
export class InsuranceService {
  constructor(private readonly db: DatabaseService) {}

  find(id: string): StoredInsurancePlan | undefined {
    return this.db.data.insurancePlans.find((p) => p.id === id);
  }

  /** `total` is filled in only when both the number of people and days are known. */
  list(people?: number, days?: number): InsurancePlan[] {
    return this.db.data.insurancePlans.map(({ sourcePrice, ...plan }) => {
      const dayPrice = this.dayPrice(sourcePrice);
      const total = people && days ? dayPrice * days * (plan.perPerson ? people : 1) : null;
      return { ...plan, dayPrice, total };
    });
  }

  /** Price and our cost of one policy. A flat-price plan costs the same for any group size. */
  quote(planId: string, people: number, days: number): { dayPrice: Money; total: Money; cost: Money } {
    const plan = this.find(planId);
    if (!plan) throw new NotFoundException('Nie znaleziono takiego planu ubezpieczenia.');
    const units = days * (plan.perPerson ? people : 1);
    const dayPrice = this.dayPrice(plan.sourcePrice);
    return { dayPrice, total: dayPrice * units, cost: plan.sourcePrice * units };
  }

  private dayPrice(sourcePrice: Money): Money {
    return applyMarkup(sourcePrice, this.db.data.settings.markupPercent);
  }
}
