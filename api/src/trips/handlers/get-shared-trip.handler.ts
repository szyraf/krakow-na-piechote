import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { TripRows } from '../trip-rows';
import type { Trip } from '../trips.contract';

/** Anyone with the link may read the plan. */
@Injectable()
export class GetSharedTripHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly rows: TripRows,
  ) {}

  execute(shareId: string): Trip {
    const trip = this.db.data.trips.find((t) => t.shareId === shareId);
    if (!trip) throw new NotFoundException('Nie znaleziono takiego planu.');
    return this.rows.toPublic(trip);
  }
}
