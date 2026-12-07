import { Injectable } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { AttractionCatalog } from '../attraction-catalog';
import type { Attraction } from '../attractions.contract';

/** Every attraction on offer in data order, parts of complexes included. */
export class ListActiveAttractionsQuery extends Request<Attraction[]> {}

@Injectable()
@Handles(ListActiveAttractionsQuery)
export class ListActiveAttractionsHandler implements RequestHandler<ListActiveAttractionsQuery> {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute(): Attraction[] {
    return this.catalog.active();
  }
}
