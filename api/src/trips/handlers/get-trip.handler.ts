import { Injectable } from '@nestjs/common';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { TripRows } from '../trip-rows';
import type { Trip } from '../trips.contract';

export class GetTripQuery extends Request<Trip> {
  constructor(
    readonly userId: string,
    readonly id: string,
  ) {
    super();
  }
}

@Injectable()
@Handles(GetTripQuery)
export class GetTripHandler implements RequestHandler<GetTripQuery> {
  constructor(private readonly rows: TripRows) {}

  execute({ userId, id }: GetTripQuery): Trip {
    return this.rows.toPublic(this.rows.own(userId, id));
  }
}
