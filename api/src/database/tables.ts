import type { Attraction, EventItem } from '../attractions/attractions.contract';
import type { User } from '../auth/auth.contract';
import type { InsurancePlan } from '../insurance/insurance.contract';
import type { Order, OrderLine } from '../orders/orders.contract';
import type { Plan, PlanRequest } from '../planner/planner.contract';
import type { ReviewTag } from '../reviews/reviews.contract';
import type { DataSource, IsoDate, Money } from '../shared.contract';
import type { TicketVariant } from '../tickets/tickets.contract';

// Rows as stored. Public shapes (`<module>.contract.ts`) are built from these by the handlers.

export type StoredUser = User & { salt: string; hash: string };
type StoredSession = { tokenHash: string; userId: string; expiresAt: string };
export type StoredOffer = {
  id: string; // `${attractionSlug}-${variant}`
  attractionSlug: string;
  variant: TicketVariant;
  label: string;
  conditions: string;
  sourcePrice: Money;
  markupPercent?: number; // overrides settings.markupPercent
  active: boolean;
  source: DataSource;
};
export type StoredTour = { slug: string; name: string; description: string; audience: string; stops: string[] };
export type StoredInsurancePlan = Omit<InsurancePlan, 'dayPrice' | 'total'> & { sourcePrice: Money };
export type StoredOrderLine = OrderLine & { unitCost: Money };
export type StoredOrder = Omit<Order, 'lines'> & { userId: string; clientOrderId: string; lines: StoredOrderLine[] };
export type StoredTrip = {
  id: string;
  userId: string;
  shareId: string;
  title: string;
  request: PlanRequest;
  plan: Plan;
  createdAt: string;
  updatedAt: string;
};
export type StoredReview = {
  id: string;
  userId: string;
  attractionSlug: string;
  rating: 1 | 2 | 3 | 4 | 5;
  tags: ReviewTag[];
  text: string;
  createdAt: IsoDate | string;
  demo: boolean;
};

export type Tables = {
  users: StoredUser[];
  sessions: StoredSession[];
  attractions: Attraction[];
  events: EventItem[];
  offers: StoredOffer[];
  tours: StoredTour[];
  insurancePlans: StoredInsurancePlan[];
  orders: StoredOrder[];
  trips: StoredTrip[];
  reviews: StoredReview[];
  settings: { markupPercent: number };
};
