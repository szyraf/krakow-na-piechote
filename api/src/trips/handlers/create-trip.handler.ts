import { ConflictException, Injectable } from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import { DatabaseService } from '../../database/database.service';
import type { StoredTrip } from '../../database/tables';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';
import { TripRows, type TripInput } from '../trip-rows';
import type { Trip } from '../trips.contract';

const MAX_TRIPS = 50;

export class CreateTripCommand extends Request<Trip> {
  constructor(
    readonly userId: string,
    readonly input: TripInput,
  ) {
    super();
  }
}

@Injectable()
@Handles(CreateTripCommand)
export class CreateTripHandler implements RequestHandler<CreateTripCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly rows: TripRows,
  ) {}

  execute({ userId, input }: CreateTripCommand): Trip {
    if (this.db.data.trips.filter((t) => t.userId === userId).length >= MAX_TRIPS)
      throw new ConflictException('Masz już 50 zapisanych planów. Usuń któryś, żeby zapisać nowy.');
    const now = new Date().toISOString();
    const trip: StoredTrip = {
      id: randomUUID(),
      userId,
      shareId: randomBytes(9).toString('base64url'),
      ...this.rows.content(input),
      createdAt: now,
      updatedAt: now,
    };
    this.db.data.trips.push(trip);
    this.db.save();
    return this.rows.toPublic(trip);
  }
}
