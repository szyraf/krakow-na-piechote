import { Injectable } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { AttractionCatalog } from '../attraction-catalog';
import type { Attraction } from '../attractions.contract';

/** Every attraction in any status, for the admin panel. */
export class ListAllAttractionsQuery extends Request<Attraction[]> {}

@Injectable()
@Handles(ListAllAttractionsQuery)
export class ListAllAttractionsHandler implements RequestHandler<ListAllAttractionsQuery> {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute(): Attraction[] {
    return this.catalog.all();
  }
}
