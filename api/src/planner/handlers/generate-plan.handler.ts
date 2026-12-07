import { Injectable } from '@nestjs/common';
import { AttractionCatalog } from '../../attractions/attraction-catalog';
import type { Plan, PlanRequest } from '../planner.contract';
import { generate } from '../planner.logic';

/** Picks places for the request and schedules them. */
@Injectable()
export class GeneratePlanHandler {
  constructor(private readonly attractions: AttractionCatalog) {}

  /** `prefer`: slugs that get a small bonus, so a regenerated plan stays close to the current one. */
  execute(request: PlanRequest, prefer: string[] = []): Plan {
    return generate(this.attractions.active(), request, prefer, this.attractions.events());
  }
}
