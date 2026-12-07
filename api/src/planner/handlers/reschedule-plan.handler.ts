import { Injectable } from '@nestjs/common';
import { ListActiveAttractionsQuery } from '../../attractions/handlers/list-active-attractions.handler';
import { ListEventsQuery } from '../../attractions/handlers/list-events.handler';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import type { Plan, PlanRequest } from '../planner.contract';
import { schedule } from '../planner.logic';

/** Times for the order chosen by the user. Unknown and inactive slugs are left out, nothing else changes. */
export class ReschedulePlanQuery extends Request<Plan> {
  constructor(
    readonly request: PlanRequest,
    readonly days: string[][],
  ) {
    super();
  }
}

@Injectable()
@Handles(ReschedulePlanQuery)
export class ReschedulePlanHandler implements RequestHandler<ReschedulePlanQuery> {
  constructor(private readonly mediator: Mediator) {}

  execute({ request, days }: ReschedulePlanQuery): Plan {
    const catalog = this.mediator.send(new ListActiveAttractionsQuery());
    return schedule(days, catalog, request, this.mediator.send(new ListEventsQuery()));
  }
}
