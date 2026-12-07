import { Injectable } from '@nestjs/common';
import { AttractionCatalog } from '../attraction-catalog';
import type { Attraction } from '../attractions.contract';

/** Every attraction on offer, parts of complexes included: for pickers and the map. */
@Injectable()
export class ListActiveAttractionsHandler {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute(): Attraction[] {
    return this.catalog.active();
  }
}
