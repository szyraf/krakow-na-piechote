import { Injectable } from '@nestjs/common';
import { ListActiveAttractionsQuery } from '../../attractions/handlers/list-active-attractions.handler';
import { ListEventsQuery } from '../../attractions/handlers/list-events.handler';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import type { Plan, PlanRequest } from '../planner.contract';
import { generate } from '../planner.logic';

/**
 * Picks places for the request and schedules them.
 * `prefer`: slugs that get a small bonus, so a regenerated plan stays close to the current one.
 */
export class GeneratePlanQuery extends Request<Plan> {
  constructor(
    readonly request: PlanRequest,
    readonly prefer: string[] = [],
  ) {
    super();
  }
}

@Injectable()
@Handles(GeneratePlanQuery)
export class GeneratePlanHandler implements RequestHandler<GeneratePlanQuery> {
  constructor(private readonly mediator: Mediator) {}

  execute({ request, prefer }: GeneratePlanQuery): Plan {
    const catalog = this.mediator.send(new ListActiveAttractionsQuery());
    return generate(catalog, request, prefer, this.mediator.send(new ListEventsQuery()));
  }
}
