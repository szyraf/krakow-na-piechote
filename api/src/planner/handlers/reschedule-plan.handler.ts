import { Injectable } from '@nestjs/common';
import { AttractionCatalog } from '../../attractions/attraction-catalog';
import type { Plan, PlanRequest } from '../planner.contract';
import { schedule } from '../planner.logic';

/** Times for the order chosen by the user. Unknown and inactive slugs are left out, nothing else changes. */
@Injectable()
export class ReschedulePlanHandler {
  constructor(private readonly attractions: AttractionCatalog) {}

  execute(request: PlanRequest, days: string[][]): Plan {
    return schedule(days, this.attractions.active(), request, this.attractions.events());
  }
}
