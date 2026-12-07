import { Injectable, NotFoundException } from '@nestjs/common';
import { FindAttractionQuery } from '../attractions/handlers/find-attraction.handler';
import { DatabaseService } from '../database/database.service';
import type { StoredTrip } from '../database/tables';
import { Mediator } from '../mediator/mediator';
import { ReschedulePlanQuery } from '../planner/handlers/reschedule-plan.handler';
import type { PlanRequest } from '../planner/planner.contract';
import type { Trip } from './trips.contract';

export type TripInput = { title?: string; request: PlanRequest; days: string[][] };

/** Reading, writing and presenting trip rows. Shared by the trip handlers, internal to the module. */
@Injectable()
export class TripRows {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediator: Mediator,
  ) {}

  /** Someone else's trip looks exactly like a missing one. */
  own(userId: string, id: string): StoredTrip {
    const trip = this.db.data.trips.find((t) => t.id === id && t.userId === userId);
    if (!trip) throw new NotFoundException('Nie znaleziono takiego planu.');
    return trip;
  }

  /** The plan is stored as a copy, so later changes to attractions do not rewrite a saved trip. */
  content({ title, request, days }: TripInput): Pick<StoredTrip, 'title' | 'request' | 'plan'> {
    return {
      title: title?.trim() || `Kraków, ${request.startDate}`,
      request,
      plan: structuredClone(this.mediator.send(new ReschedulePlanQuery(request, days))),
    };
  }

  /** The public shape carries nothing about the owner. */
  toPublic({ userId: _owner, ...trip }: StoredTrip): Trip {
    const visited = new Set(trip.plan.days.flatMap((day) => day.stops));
    const archivedStops = [...visited].filter(
      (slug) => this.mediator.send(new FindAttractionQuery(slug))?.status !== 'active',
    );
    return { ...trip, archivedStops };
  }
}
