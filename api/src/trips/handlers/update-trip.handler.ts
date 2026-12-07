import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { TripRows, type TripInput } from '../trip-rows';
import type { Trip } from '../trips.contract';

/** Recomputes the plan. The id and the share link stay. */
@Injectable()
export class UpdateTripHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly rows: TripRows,
  ) {}

  execute(userId: string, id: string, input: TripInput): Trip {
    const trip = this.rows.own(userId, id);
    Object.assign(trip, this.rows.content(input), { updatedAt: new Date().toISOString() });
    this.db.save();
    return this.rows.toPublic(trip);
  }
}
