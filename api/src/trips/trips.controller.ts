import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../auth/auth.contract';
import { AuthGuard, CurrentUser } from '../auth/guards';
import { parse } from '../common';
import { daysSchema, planRequestSchema } from '../planner/planner.schemas';
import { CreateTripHandler } from './handlers/create-trip.handler';
import { DeleteTripHandler } from './handlers/delete-trip.handler';
import { GetSharedTripHandler } from './handlers/get-shared-trip.handler';
import { GetTripHandler } from './handlers/get-trip.handler';
import { ListTripsHandler } from './handlers/list-trips.handler';
import { UpdateTripHandler } from './handlers/update-trip.handler';

const tripSchema = z.object({
  title: z.string().trim().max(80, 'Tytuł może mieć najwyżej 80 znaków.').optional(),
  request: planRequestSchema,
  days: daysSchema,
});

@Controller('trips')
export class TripsController {
  constructor(
    private readonly createTrip: CreateTripHandler,
    private readonly listTrips: ListTripsHandler,
    private readonly getSharedTrip: GetSharedTripHandler,
    private readonly getTrip: GetTripHandler,
    private readonly updateTrip: UpdateTripHandler,
    private readonly deleteTrip: DeleteTripHandler,
  ) {}

  @Post()
  @UseGuards(AuthGuard)
  create(@CurrentUser() user: User, @Body() body: unknown) {
    return this.createTrip.execute(user.id, parse(tripSchema, body));
  }

  @Get()
  @UseGuards(AuthGuard)
  list(@CurrentUser() user: User) {
    return this.listTrips.execute(user.id);
  }

  // Public, and declared before ':id', otherwise "shared" would be read as an id.
  @Get('shared/:shareId')
  shared(@Param('shareId') shareId: string) {
    return this.getSharedTrip.execute(shareId);
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  get(@CurrentUser() user: User, @Param('id') id: string) {
    return this.getTrip.execute(user.id, id);
  }

  @Put(':id')
  @UseGuards(AuthGuard)
  update(@CurrentUser() user: User, @Param('id') id: string, @Body() body: unknown) {
    return this.updateTrip.execute(user.id, id, parse(tripSchema, body));
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  remove(@CurrentUser() user: User, @Param('id') id: string) {
    this.deleteTrip.execute(user.id, id);
  }
}
