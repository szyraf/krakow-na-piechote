import { Injectable } from '@nestjs/common';
import { AttractionCatalog } from '../attraction-catalog';
import type { Attraction } from '../attractions.contract';

/** Every attraction in any status, for the admin panel. */
@Injectable()
export class ListAllAttractionsHandler {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute(): Attraction[] {
    return this.catalog.all();
  }
}
