import { Injectable, NotFoundException } from '@nestjs/common';
import { ListActiveAttractionsQuery } from '../../attractions/handlers/list-active-attractions.handler';
import { DatabaseService } from '../../database/database.service';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import { buildTour } from '../build-tour';
import type { Tour } from '../tours.contract';

export class GetTourQuery extends Request<Tour> {
  constructor(readonly slug: string) {
    super();
  }
}

@Injectable()
@Handles(GetTourQuery)
export class GetTourHandler implements RequestHandler<GetTourQuery> {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediator: Mediator,
  ) {}

  execute({ slug }: GetTourQuery): Tour {
    const stored = this.db.data.tours.find((t) => t.slug === slug);
    const tour = stored && buildTour(stored, this.mediator.send(new ListActiveAttractionsQuery()));
    if (!tour) throw new NotFoundException('Nie znaleziono takiej trasy.');
    return tour;
  }
}
