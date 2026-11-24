import { Injectable, NotFoundException } from '@nestjs/common';
import { AttractionsService } from '../attractions/attractions.service';
import type { Attraction, Plan, PlanRequest } from '../contract';
import { alternatives, generate, schedule } from './planner.logic';

@Injectable()
export class PlannerService {
  constructor(private readonly attractions: AttractionsService) {}

  /** `prefer`: slugs that get a small bonus, so a regenerated plan stays close to the current one. */
  generate(request: PlanRequest, prefer: string[] = []): Plan {
    return generate(this.attractions.allActive(), request, prefer, this.attractions.events());
  }

  /** Times for the order chosen by the user. Unknown and inactive slugs are left out, nothing else changes. */
  reschedule(request: PlanRequest, days: string[][]): Plan {
    return schedule(days, this.attractions.allActive(), request, this.attractions.events());
  }

  alternatives(request: PlanRequest, days: string[][], slug: string): Attraction[] {
    const target = this.attractions.find(slug);
    if (!target) throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    return alternatives(this.attractions.allActive(), request, days.flat(), target);
  }
}
