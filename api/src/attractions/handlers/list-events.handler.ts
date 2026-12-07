import { Injectable } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { AttractionCatalog } from '../attraction-catalog';
import type { EventItem } from '../attractions.contract';

/** Events of one attraction, or all events when no slug is given. */
export class ListEventsQuery extends Request<EventItem[]> {
  constructor(readonly attractionSlug?: string) {
    super();
  }
}

@Injectable()
@Handles(ListEventsQuery)
export class ListEventsHandler implements RequestHandler<ListEventsQuery> {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute({ attractionSlug }: ListEventsQuery): EventItem[] {
    return this.catalog.events(attractionSlug);
  }
}
