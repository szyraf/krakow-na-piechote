import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { TripRows } from '../trip-rows';
import type { Trip } from '../trips.contract';

/** Newest first: rows are appended, so that is the reverse of the stored order. */
@Injectable()
export class ListTripsHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly rows: TripRows,
  ) {}

  execute(userId: string): Trip[] {
    return this.db.data.trips
      .filter((t) => t.userId === userId)
      .reverse()
      .map((t) => this.rows.toPublic(t));
  }
}
