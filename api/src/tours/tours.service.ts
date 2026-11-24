import { Injectable, NotFoundException } from '@nestjs/common';
import { AttractionsService } from '../attractions/attractions.service';
import { walkKm, walkMinutes } from '../common';
import type { Tour } from '../contract';
import { DatabaseService } from '../database/database.service';
import type { StoredTour } from '../database/tables';

@Injectable()
export class ToursService {
  constructor(
    private readonly db: DatabaseService,
    private readonly attractions: AttractionsService,
  ) {}

  list(): Tour[] {
    return this.db.data.tours.flatMap((t) => this.build(t) ?? []);
  }

  find(slug: string): Tour {
    const stored = this.db.data.tours.find((t) => t.slug === slug);
    const tour = stored && this.build(stored);
    if (!tour) throw new NotFoundException('Nie znaleziono takiej trasy.');
    return tour;
  }

  /** Only active stops are shown. A tour left with fewer than two is not a walk any more, so it disappears. */
  private build({ stops: slugs, ...tour }: StoredTour): Tour | null {
    const active = this.attractions.allActive();
    const stops = slugs.flatMap((slug) => active.find((a) => a.slug === slug) ?? []);
    if (stops.length < 2) return null;
    let distanceKm = 0;
    let walkMin = 0;
    for (let i = 1; i < stops.length; i++) {
      const legKm = walkKm(stops[i - 1], stops[i]);
      distanceKm += legKm;
      walkMin += walkMinutes(legKm);
    }
    const visitMin = stops.reduce((sum, a) => sum + a.durationMin, 0);
    return {
      ...tour,
      stops,
      walkKm: Math.round(distanceKm * 10) / 10,
      walkMin,
      visitMin,
      totalMin: visitMin + walkMin,
      paidStops: stops.filter((a) => a.paid).length,
    };
  }
}
