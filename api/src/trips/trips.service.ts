import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import { AttractionsService } from '../attractions/attractions.service';
import type { PlanRequest, Trip } from '../contract';
import { DatabaseService } from '../database/database.service';
import type { StoredTrip } from '../database/tables';
import { PlannerService } from '../planner/planner.service';

export type TripInput = { title?: string; request: PlanRequest; days: string[][] };

const MAX_TRIPS = 50;

@Injectable()
export class TripsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly planner: PlannerService,
    private readonly attractions: AttractionsService,
  ) {}

  create(userId: string, input: TripInput): Trip {
    if (this.db.data.trips.filter((t) => t.userId === userId).length >= MAX_TRIPS)
      throw new ConflictException('Masz już 50 zapisanych planów. Usuń któryś, żeby zapisać nowy.');
    const now = new Date().toISOString();
    const trip: StoredTrip = {
      id: randomUUID(),
      userId,
      shareId: randomBytes(9).toString('base64url'),
      ...this.content(input),
      createdAt: now,
      updatedAt: now,
    };
    this.db.data.trips.push(trip);
    this.db.save();
    return this.toPublic(trip);
  }

  /** Newest first: rows are appended, so that is the reverse of the stored order. */
  list(userId: string): Trip[] {
    return this.db.data.trips
      .filter((t) => t.userId === userId)
      .reverse()
      .map((t) => this.toPublic(t));
  }

  get(userId: string, id: string): Trip {
    return this.toPublic(this.own(userId, id));
  }

  update(userId: string, id: string, input: TripInput): Trip {
    const trip = this.own(userId, id);
    Object.assign(trip, this.content(input), { updatedAt: new Date().toISOString() });
    this.db.save();
    return this.toPublic(trip);
  }

  remove(userId: string, id: string): void {
    const trip = this.own(userId, id);
    this.db.data.trips = this.db.data.trips.filter((t) => t !== trip);
    this.db.save();
  }

  /** Anyone with the link may read the plan. The public shape carries nothing about the owner. */
  shared(shareId: string): Trip {
    const trip = this.db.data.trips.find((t) => t.shareId === shareId);
    if (!trip) throw new NotFoundException('Nie znaleziono takiego planu.');
    return this.toPublic(trip);
  }

  /** Someone else's trip looks exactly like a missing one. */
  private own(userId: string, id: string): StoredTrip {
    const trip = this.db.data.trips.find((t) => t.id === id && t.userId === userId);
    if (!trip) throw new NotFoundException('Nie znaleziono takiego planu.');
    return trip;
  }

  /** The plan is stored as a copy, so later changes to attractions do not rewrite a saved trip. */
  private content({ title, request, days }: TripInput): Pick<StoredTrip, 'title' | 'request' | 'plan'> {
    return {
      title: title?.trim() || `Kraków, ${request.startDate}`,
      request,
      plan: structuredClone(this.planner.reschedule(request, days)),
    };
  }

  private toPublic({ userId: _owner, ...trip }: StoredTrip): Trip {
    const visited = new Set(trip.plan.days.flatMap((day) => day.stops));
    const archivedStops = [...visited].filter((slug) => this.attractions.find(slug)?.status !== 'active');
    return { ...trip, archivedStops };
  }
}
