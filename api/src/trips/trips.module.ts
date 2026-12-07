import { Module } from '@nestjs/common';
import { CreateTripHandler } from './handlers/create-trip.handler';
import { DeleteTripHandler } from './handlers/delete-trip.handler';
import { GetSharedTripHandler } from './handlers/get-shared-trip.handler';
import { GetTripHandler } from './handlers/get-trip.handler';
import { ListTripsHandler } from './handlers/list-trips.handler';
import { UpdateTripHandler } from './handlers/update-trip.handler';
import { TripRows } from './trip-rows';
import { TripsController } from './trips.controller';

@Module({
  controllers: [TripsController],
  providers: [
    TripRows,
    CreateTripHandler,
    ListTripsHandler,
    GetTripHandler,
    UpdateTripHandler,
    DeleteTripHandler,
    GetSharedTripHandler,
  ],
})
export class TripsModule {}
