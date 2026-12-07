import { Injectable, NotFoundException } from '@nestjs/common';
import type { Attraction } from '../../attractions/attractions.contract';
import { FindAttractionQuery } from '../../attractions/handlers/find-attraction.handler';
import { ListActiveAttractionsQuery } from '../../attractions/handlers/list-active-attractions.handler';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import type { PlanRequest } from '../planner.contract';
import { alternatives } from '../planner.logic';

/** Places that could replace one stop of the plan. */
export class FindAlternativesQuery extends Request<Attraction[]> {
  constructor(
    readonly request: PlanRequest,
    readonly days: string[][],
    readonly slug: string,
  ) {
    super();
  }
}

@Injectable()
@Handles(FindAlternativesQuery)
export class FindAlternativesHandler implements RequestHandler<FindAlternativesQuery> {
  constructor(private readonly mediator: Mediator) {}

  execute({ request, days, slug }: FindAlternativesQuery): Attraction[] {
    const target = this.mediator.send(new FindAttractionQuery(slug));
    if (!target) throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    return alternatives(this.mediator.send(new ListActiveAttractionsQuery()), request, days.flat(), target);
  }
}
