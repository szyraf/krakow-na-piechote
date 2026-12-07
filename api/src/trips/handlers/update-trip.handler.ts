import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { TripRows, type TripInput } from '../trip-rows';
import type { Trip } from '../trips.contract';

/** Recomputes the plan. The id and the share link stay. */
export class UpdateTripCommand extends Request<Trip> {
  constructor(
    readonly userId: string,
    readonly id: string,
    readonly input: TripInput,
  ) {
    super();
  }
}

@Injectable()
@Handles(UpdateTripCommand)
export class UpdateTripHandler implements RequestHandler<UpdateTripCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly rows: TripRows,
  ) {}

  execute({ userId, id, input }: UpdateTripCommand): Trip {
    const trip = this.rows.own(userId, id);
    Object.assign(trip, this.rows.content(input), { updatedAt: new Date().toISOString() });
    this.db.save();
    return this.rows.toPublic(trip);
  }
}
