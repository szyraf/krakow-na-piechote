import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { TripRows } from '../trip-rows';

@Injectable()
export class DeleteTripHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly rows: TripRows,
  ) {}

  execute(userId: string, id: string): void {
    const trip = this.rows.own(userId, id);
    this.db.data.trips = this.db.data.trips.filter((t) => t !== trip);
    this.db.save();
  }
}
