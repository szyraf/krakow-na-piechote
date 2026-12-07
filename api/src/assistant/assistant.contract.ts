import type { Plan, PlanRequest } from '../planner/planner.contract';

export type Proposal = {
  understood: boolean;
  reply: string;
  changes: string[];
  request: PlanRequest | null;
  plan: Plan | null;
};
