import { Injectable } from '@nestjs/common';
import { ListActiveAttractionsQuery } from '../../attractions/handlers/list-active-attractions.handler';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import { GeneratePlanQuery } from '../../planner/handlers/generate-plan.handler';
import type { PlanRequest } from '../../planner/planner.contract';
import type { Proposal } from '../assistant.contract';
import { parseIntent } from '../intent';

const LIST_LIMIT = 20;

/** Reads the message and returns a changed request with its plan. Saves nothing: the user accepts or rejects it. */
export class ProposeChangesQuery extends Request<Proposal> {
  constructor(
    readonly request: PlanRequest,
    readonly days: string[][],
    readonly message: string,
  ) {
    super();
  }
}

@Injectable()
@Handles(ProposeChangesQuery)
export class ProposeChangesHandler implements RequestHandler<ProposeChangesQuery> {
  constructor(private readonly mediator: Mediator) {}

  execute({ request, days, message }: ProposeChangesQuery): Proposal {
    const catalog = this.mediator.send(new ListActiveAttractionsQuery());
    const current = days.map((day) => day.filter((slug) => catalog.some((a) => a.slug === slug)));
    const changes = parseIntent(message, catalog, current.flat());
    if (changes.length === 0)
      return {
        understood: false,
        reply:
          'Nie rozumiem tego polecenia. Spróbuj na przykład: Będzie padać. Mniej chodzenia. Taniej. Bez muzeów. Dodaj Smoczą Jamę.',
        changes: [],
        request: null,
        plan: null,
      };

    const next = structuredClone(request);
    for (const change of changes) change.apply(next);
    // The request schema allows 20 slugs per list: the newest wishes stay.
    next.avoid = [...new Set(next.avoid)].slice(-LIST_LIMIT);
    next.mustSee = [...new Set(next.mustSee)].slice(-LIST_LIMIT);

    // Preferring the current visits keeps the new plan as close to the old one as the changes allow.
    const prefer = current.flat().filter((slug) => !next.avoid.includes(slug));
    const plan = this.mediator.send(new GeneratePlanQuery(next, prefer));
    const stops = plan.days.map((day) => day.stops);
    if (JSON.stringify(stops) === JSON.stringify(current))
      return { understood: true, reply: 'Plan już to spełnia, nic nie trzeba zmieniać.', changes: [], request: next, plan };

    // Both the current stops and the new plan hold only active slugs, so the active catalogue has every name.
    const names = (slugs: string[]) => slugs.map((slug) => catalog.find((a) => a.slug === slug)?.name ?? slug).join(', ');
    const removed = current.flat().filter((slug) => !stops.flat().includes(slug));
    const added = stops.flat().filter((slug) => !current.flat().includes(slug));
    const lines = changes.map((change) => change.text);
    if (removed.length > 0) lines.push(`Usunięto: ${names(removed)}`);
    if (added.length > 0) lines.push(`Dodano: ${names(added)}`);
    return { understood: true, reply: 'Proponuję takie zmiany. Zatwierdź je albo odrzuć.', changes: lines, request: next, plan };
  }
}
