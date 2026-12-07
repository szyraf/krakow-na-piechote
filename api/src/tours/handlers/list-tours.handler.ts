import { Injectable } from '@nestjs/common';
import { ListActiveAttractionsQuery } from '../../attractions/handlers/list-active-attractions.handler';
import { DatabaseService } from '../../database/database.service';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import { buildTour } from '../build-tour';
import type { Tour } from '../tours.contract';

export class ListToursQuery extends Request<Tour[]> {}

@Injectable()
@Handles(ListToursQuery)
export class ListToursHandler implements RequestHandler<ListToursQuery> {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediator: Mediator,
  ) {}

  execute(): Tour[] {
    const active = this.mediator.send(new ListActiveAttractionsQuery());
    return this.db.data.tours.flatMap((t) => buildTour(t, active) ?? []);
  }
}
