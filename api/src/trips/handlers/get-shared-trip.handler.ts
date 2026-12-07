import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { TripRows } from '../trip-rows';
import type { Trip } from '../trips.contract';

/** Anyone with the link may read the plan. */
export class GetSharedTripQuery extends Request<Trip> {
  constructor(readonly shareId: string) {
    super();
  }
}

@Injectable()
@Handles(GetSharedTripQuery)
export class GetSharedTripHandler implements RequestHandler<GetSharedTripQuery> {
  constructor(
    private readonly db: DatabaseService,
    private readonly rows: TripRows,
  ) {}

  execute({ shareId }: GetSharedTripQuery): Trip {
    const trip = this.db.data.trips.find((t) => t.shareId === shareId);
    if (!trip) throw new NotFoundException('Nie znaleziono takiego planu.');
    return this.rows.toPublic(trip);
  }
}
