import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../auth/auth.contract';
import { AuthGuard, CurrentUser } from '../auth/guards';
import { parse } from '../common';
import { Mediator } from '../mediator/mediator';
import { daysSchema, planRequestSchema } from '../planner/planner.schemas';
import { CreateTripCommand } from './handlers/create-trip.handler';
import { DeleteTripCommand } from './handlers/delete-trip.handler';
import { GetSharedTripQuery } from './handlers/get-shared-trip.handler';
import { GetTripQuery } from './handlers/get-trip.handler';
import { ListTripsQuery } from './handlers/list-trips.handler';
import { UpdateTripCommand } from './handlers/update-trip.handler';

const tripSchema = z.object({
  title: z.string().trim().max(80, 'Tytuł może mieć najwyżej 80 znaków.').optional(),
  request: planRequestSchema,
  days: daysSchema,
});

@Controller('trips')
export class TripsController {
  constructor(private readonly mediator: Mediator) {}

  @Post()
  @UseGuards(AuthGuard)
  create(@CurrentUser() user: User, @Body() body: unknown) {
    return this.mediator.send(new CreateTripCommand(user.id, parse(tripSchema, body)));
  }

  @Get()
  @UseGuards(AuthGuard)
  list(@CurrentUser() user: User) {
    return this.mediator.send(new ListTripsQuery(user.id));
  }

  // Public, and declared before ':id', otherwise "shared" would be read as an id.
  @Get('shared/:shareId')
  shared(@Param('shareId') shareId: string) {
    return this.mediator.send(new GetSharedTripQuery(shareId));
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  get(@CurrentUser() user: User, @Param('id') id: string) {
    return this.mediator.send(new GetTripQuery(user.id, id));
  }

  @Put(':id')
  @UseGuards(AuthGuard)
  update(@CurrentUser() user: User, @Param('id') id: string, @Body() body: unknown) {
    return this.mediator.send(new UpdateTripCommand(user.id, id, parse(tripSchema, body)));
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  remove(@CurrentUser() user: User, @Param('id') id: string) {
    this.mediator.send(new DeleteTripCommand(user.id, id));
  }
}
