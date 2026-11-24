import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, CurrentUser } from '../auth/auth.service';
import { parse } from '../common';
import type { User } from '../contract';
import { daysSchema, planRequestSchema } from '../planner/planner.controller';
import { TripsService } from './trips.service';

const tripSchema = z.object({
  title: z.string().trim().max(80, 'Tytuł może mieć najwyżej 80 znaków.').optional(),
  request: planRequestSchema,
  days: daysSchema,
});

@Controller('trips')
export class TripsController {
  constructor(private readonly trips: TripsService) {}

  @Post()
  @UseGuards(AuthGuard)
  create(@CurrentUser() user: User, @Body() body: unknown) {
    return this.trips.create(user.id, parse(tripSchema, body));
  }

  @Get()
  @UseGuards(AuthGuard)
  list(@CurrentUser() user: User) {
    return this.trips.list(user.id);
  }

  // Public, and declared before ':id', otherwise "shared" would be read as an id.
  @Get('shared/:shareId')
  shared(@Param('shareId') shareId: string) {
    return this.trips.shared(shareId);
  }

  @Get(':id')
  @UseGuards(AuthGuard)
  get(@CurrentUser() user: User, @Param('id') id: string) {
    return this.trips.get(user.id, id);
  }

  @Put(':id')
  @UseGuards(AuthGuard)
  update(@CurrentUser() user: User, @Param('id') id: string, @Body() body: unknown) {
    return this.trips.update(user.id, id, parse(tripSchema, body));
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  remove(@CurrentUser() user: User, @Param('id') id: string) {
    this.trips.remove(user.id, id);
  }
}
