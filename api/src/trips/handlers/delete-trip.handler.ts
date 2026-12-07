import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { TripRows } from '../trip-rows';

export class DeleteTripCommand extends Request<void> {
  constructor(
    readonly userId: string,
    readonly id: string,
  ) {
    super();
  }
}

@Injectable()
@Handles(DeleteTripCommand)
export class DeleteTripHandler implements RequestHandler<DeleteTripCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly rows: TripRows,
  ) {}

  execute({ userId, id }: DeleteTripCommand): void {
    const trip = this.rows.own(userId, id);
    this.db.data.trips = this.db.data.trips.filter((t) => t !== trip);
    this.db.save();
  }
}
