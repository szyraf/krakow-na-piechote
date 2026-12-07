import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { TripRows } from '../trip-rows';
import type { Trip } from '../trips.contract';

/** Newest first: rows are appended, so that is the reverse of the stored order. */
export class ListTripsQuery extends Request<Trip[]> {
  constructor(readonly userId: string) {
    super();
  }
}

@Injectable()
@Handles(ListTripsQuery)
export class ListTripsHandler implements RequestHandler<ListTripsQuery> {
  constructor(
    private readonly db: DatabaseService,
    private readonly rows: TripRows,
  ) {}

  execute({ userId }: ListTripsQuery): Trip[] {
    return this.db.data.trips
      .filter((t) => t.userId === userId)
      .reverse()
      .map((t) => this.rows.toPublic(t));
  }
}
