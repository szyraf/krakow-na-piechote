import { Injectable } from '@nestjs/common';
import { normalize } from '../../common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { AttractionCatalog } from '../attraction-catalog';
import type { Attraction } from '../attractions.contract';

/** Query string filters. A filter is on only when its value is the text 'true'. */
type AttractionFilters = {
  q?: string;
  category?: string;
  kids?: string;
  wheelchair?: string;
  indoor?: string;
  free?: string;
};

/**
 * The catalogue: active places in data order. Parts of a complex are listed on the page of the complex,
 * so they are left out here, unless the visitor searches by text: "Smocza Jama" must be found although it is a part of Wawel.
 */
export class ListAttractionsQuery extends Request<Attraction[]> {
  constructor(readonly filters: AttractionFilters = {}) {
    super();
  }
}

@Injectable()
@Handles(ListAttractionsQuery)
export class ListAttractionsHandler implements RequestHandler<ListAttractionsQuery> {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute({ filters }: ListAttractionsQuery): Attraction[] {
    const q = normalize(filters.q?.trim() ?? '');
    return this.catalog.active().filter(
      (a) =>
        (q ? normalize(`${a.name} ${a.short} ${a.tags.join(' ')}`).includes(q) : !a.parentSlug) &&
        (!filters.category || a.category === filters.category) &&
        (filters.kids !== 'true' || a.kids) &&
        // "unknown" never counts as accessible
        (filters.wheelchair !== 'true' || a.accessibility.wheelchair === 'yes') &&
        (filters.indoor !== 'true' || a.indoor) &&
        (filters.free !== 'true' || !a.paid),
    );
  }
}
