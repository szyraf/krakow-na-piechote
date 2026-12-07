import { Injectable } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { AttractionCatalog } from '../attraction-catalog';
import type { Attraction } from '../attractions.contract';

/** One attraction in any status, or undefined. The caller decides what its status allows. */
export class FindAttractionQuery extends Request<Attraction | undefined> {
  constructor(readonly slug: string) {
    super();
  }
}

@Injectable()
@Handles(FindAttractionQuery)
export class FindAttractionHandler implements RequestHandler<FindAttractionQuery> {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute({ slug }: FindAttractionQuery): Attraction | undefined {
    return this.catalog.find(slug);
  }
}
