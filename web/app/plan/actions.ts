"use server";

import type { Attraction, Plan, PlanRequest, Proposal, Trip } from "@contract";
import { api, ApiError, attempt, json, publicUrl, type Result } from "@/lib/api";

// Everything the plan editor asks the API for. Input is validated by the API itself.

/** A new plan chosen and ordered by the planner. */
export async function generatePlan(request: PlanRequest): Promise<Result<Plan>> {
  return attempt(() => api<Plan>("/planner/generate", json("POST", request)));
}

/** Clock times for the order of places chosen by the visitor. Nothing is moved or removed. */
export async function reschedulePlan(request: PlanRequest, days: string[][]): Promise<Result<Plan>> {
  return attempt(() => api<Plan>("/planner/reschedule", json("POST", { request, days })));
}

/** Up to three places that could replace `slug` in the plan. */
export async function planAlternatives(request: PlanRequest, days: string[][], slug: string): Promise<Result<Attraction[]>> {
  return attempt(() => api<Attraction[]>("/planner/alternatives", json("POST", { request, days, slug })));
}

/** What the assistant would change for a text command. Nothing is applied until the visitor accepts it. */
export async function askAssistant(request: PlanRequest, days: string[][], message: string): Promise<Result<Proposal>> {
  return attempt(() => api<Proposal>("/assistant/propose", json("POST", { request, days, message })));
}

/**
 * Saves a new trip, or the trip with `id` when given. `shareUrl` is the read-only address to pass on.
 * A trip that is gone (deleted, or saved from another account) is saved as a new one, so saving never loses the plan.
 */
export async function saveTrip(input: {
  id?: string;
  title: string;
  request: PlanRequest;
  days: string[][];
}): Promise<Result<{ trip: Trip; shareUrl: string }>> {
  const { id, ...body } = input;
  const create = () => api<Trip>("/trips", json("POST", body));
  return attempt(async () => {
    const trip = id
      ? await api<Trip>(`/trips/${encodeURIComponent(id)}`, json("PUT", body)).catch((error: unknown) => {
          if (error instanceof ApiError && error.status === 404) return create();
          throw error;
        })
      : await create();
    return { trip, shareUrl: `${publicUrl()}/p/${trip.shareId}` };
  });
}

export async function deleteTrip(id: string): Promise<Result<null>> {
  return attempt(async () => {
    await api<void>(`/trips/${encodeURIComponent(id)}`, json("DELETE"));
    return null;
  });
}
