import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { Attraction, EventItem } from './attractions.contract';

/** Read-only access to attraction rows, shared by the handlers of this module. Other modules send queries. */
@Injectable()
export class AttractionCatalog {
  constructor(private readonly db: DatabaseService) {}

  /** Every attraction in any status. */
  all(): Attraction[] {
    return this.db.data.attractions;
  }

  /** Attractions on offer, including parts of complexes. */
  active(): Attraction[] {
    return this.db.data.attractions.filter((a) => a.status === 'active');
  }

  find(slug: string): Attraction | undefined {
    return this.db.data.attractions.find((a) => a.slug === slug);
  }

  events(attractionSlug?: string): EventItem[] {
    return attractionSlug ? this.db.data.events.filter((e) => e.attractionSlug === attractionSlug) : this.db.data.events;
  }
}
