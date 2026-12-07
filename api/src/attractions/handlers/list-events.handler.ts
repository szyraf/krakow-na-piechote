import { Injectable } from '@nestjs/common';
import { AttractionCatalog } from '../attraction-catalog';
import type { EventItem } from '../attractions.contract';

/** Events of one attraction, or all events when no slug is given. */
@Injectable()
export class ListEventsHandler {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute(attractionSlug?: string): EventItem[] {
    return this.catalog.events(attractionSlug);
  }
}
