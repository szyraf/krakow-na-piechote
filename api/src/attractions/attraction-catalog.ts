import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import type { Attraction, EventItem } from './attractions.contract';

/** Read-only access to attractions and their events. The one thing other modules get from this module. */
@Injectable()
export class AttractionCatalog {
  constructor(private readonly db: DatabaseService) {}

  /** Every attraction in any status. For history and for modules that check the status themselves. */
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
