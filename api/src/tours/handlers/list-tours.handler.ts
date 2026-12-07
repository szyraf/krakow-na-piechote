import { Injectable } from '@nestjs/common';
import { AttractionCatalog } from '../../attractions/attraction-catalog';
import { DatabaseService } from '../../database/database.service';
import { buildTour } from '../build-tour';
import type { Tour } from '../tours.contract';

@Injectable()
export class ListToursHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly attractions: AttractionCatalog,
  ) {}

  execute(): Tour[] {
    const active = this.attractions.active();
    return this.db.data.tours.flatMap((t) => buildTour(t, active) ?? []);
  }
}
