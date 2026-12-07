import { Injectable, NotFoundException } from '@nestjs/common';
import { AttractionCatalog } from '../../attractions/attraction-catalog';
import { DatabaseService } from '../../database/database.service';
import { buildTour } from '../build-tour';
import type { Tour } from '../tours.contract';

@Injectable()
export class GetTourHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly attractions: AttractionCatalog,
  ) {}

  execute(slug: string): Tour {
    const stored = this.db.data.tours.find((t) => t.slug === slug);
    const tour = stored && buildTour(stored, this.attractions.active());
    if (!tour) throw new NotFoundException('Nie znaleziono takiej trasy.');
    return tour;
  }
}
