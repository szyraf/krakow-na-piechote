import { Injectable, NotFoundException } from '@nestjs/common';
import { AttractionCatalog } from '../../attractions/attraction-catalog';
import type { Attraction } from '../../attractions/attractions.contract';
import type { PlanRequest } from '../planner.contract';
import { alternatives } from '../planner.logic';

/** Places that could replace one stop of the plan. */
@Injectable()
export class FindAlternativesHandler {
  constructor(private readonly attractions: AttractionCatalog) {}

  execute(request: PlanRequest, days: string[][], slug: string): Attraction[] {
    const target = this.attractions.find(slug);
    if (!target) throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    return alternatives(this.attractions.active(), request, days.flat(), target);
  }
}
