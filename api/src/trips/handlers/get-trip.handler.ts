import { Injectable } from '@nestjs/common';
import { TripRows } from '../trip-rows';
import type { Trip } from '../trips.contract';

@Injectable()
export class GetTripHandler {
  constructor(private readonly rows: TripRows) {}

  execute(userId: string, id: string): Trip {
    return this.rows.toPublic(this.rows.own(userId, id));
  }
}
