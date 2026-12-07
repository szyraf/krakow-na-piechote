import type { Plan, PlanRequest } from '../planner/planner.contract';

export type Trip = {
  id: string;
  shareId: string;
  title: string;
  request: PlanRequest;
  plan: Plan; // snapshot taken when the trip was saved
  archivedStops: string[]; // visit slugs whose attraction is no longer active
  createdAt: string;
  updatedAt: string;
};
