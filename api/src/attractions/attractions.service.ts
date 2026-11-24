import { Injectable, NotFoundException } from '@nestjs/common';
import { haversineKm, normalize } from '../common';
import type { Attraction, AttractionDetail, Category, EventItem } from '../contract';
import { DatabaseService } from '../database/database.service';
import { categories } from '../database/seed/attractions';

/** Query string filters. A filter is on only when its value is the text 'true'. */
export type AttractionFilters = {
  q?: string;
  category?: string;
  kids?: string;
  wheelchair?: string;
  indoor?: string;
  free?: string;
};

@Injectable()
export class AttractionsService {
  constructor(private readonly db: DatabaseService) {}

  /** Every attraction in any status. For history, the admin panel and other modules that check the status themselves. */
  everything(): Attraction[] {
    return this.db.data.attractions;
  }

  /** Attractions on offer, including parts of complexes. */
  allActive(): Attraction[] {
    return this.db.data.attractions.filter((a) => a.status === 'active');
  }

  find(slug: string): Attraction | undefined {
    return this.db.data.attractions.find((a) => a.slug === slug);
  }

  categories(): Category[] {
    const topLevel = this.allActive().filter((a) => !a.parentSlug);
    return categories.map((c) => ({ ...c, count: topLevel.filter((a) => a.category === c.slug).length }));
  }

  /**
   * The catalogue: active places in data order. Parts of a complex are listed on the page of the complex,
   * so they are left out here, unless the visitor searches by text: "Smocza Jama" must be found although it is a part of Wawel.
   */
  list(filters: AttractionFilters = {}): Attraction[] {
    const q = normalize(filters.q?.trim() ?? '');
    return this.allActive().filter(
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

  detail(slug: string): AttractionDetail {
    const a = this.find(slug);
    if (!a || a.status === 'draft') throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    const active = this.allActive();
    const parent = a.parentSlug ? this.find(a.parentSlug) : undefined;
    const nearby = active
      .filter((x) => !x.parentSlug && x.slug !== a.slug && x.slug !== a.parentSlug)
      .map((x) => ({ ...x, distanceKm: Math.round(haversineKm(a, x) * 10) / 10 }))
      .sort((x, y) => x.distanceKm - y.distanceKm)
      .slice(0, 3);
    const related = a.relations.flatMap((r) => {
      const target = active.find((x) => x.slug === r.slug);
      return target ? [{ ...r, name: target.name }] : [];
    });
    return {
      ...a,
      parent: parent ? { slug: parent.slug, name: parent.name } : null,
      parts: active.filter((x) => x.parentSlug === a.slug),
      nearby,
      related,
      events: this.events(slug),
    };
  }

  events(attractionSlug?: string): EventItem[] {
    return attractionSlug ? this.db.data.events.filter((e) => e.attractionSlug === attractionSlug) : this.db.data.events;
  }

  add(attraction: Attraction): Attraction {
    this.db.data.attractions.push(attraction);
    this.db.save();
    return attraction;
  }

  update(slug: string, patch: Partial<Attraction>): Attraction {
    const a = this.find(slug);
    if (!a) throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    Object.assign(a, patch);
    this.db.save();
    return a;
  }
}
