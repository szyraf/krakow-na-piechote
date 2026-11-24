// Shared contract between api and web. Types only: web imports this file with `import type`.

export type Money = number; // grosze, integer
export type IsoDate = string; // 'YYYY-MM-DD', Europe/Warsaw
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7; // ISO: 1 = Monday
export type Status4 = 'yes' | 'partial' | 'no' | 'unknown';
export type CategorySlug = 'zabytki' | 'koscioly' | 'muzea' | 'parki-i-widoki' | 'place-i-dzielnice';
export type Category = { slug: CategorySlug; name: string; description: string; count: number };

export type DataSource = { kind: 'demo' | 'wikipedia' | 'wikivoyage' | 'official'; url?: string; checkedAt: IsoDate };
export type Photo = {
  src: string;
  width: number;
  height: number;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
};
export type Accessibility = {
  wheelchair: Status4;
  stroller: Status4;
  toilet: Status4;
  braille: Status4;
  audioGuide: Status4;
  inductionLoop: Status4;
};
/** null: open area, always accessible. Missing weekday key: closed that day. Times 'HH:MM'. */
export type Hours = Partial<Record<Weekday, [open: string, close: string]>> | null;
export type Relation = { type: 'RECOMMENDED_AFTER' | 'SAME_TICKET' | 'ALTERNATIVE_TO'; slug: string };
export type AttractionStatus = 'active' | 'closed' | 'archived' | 'draft';

export type Attraction = {
  slug: string;
  name: string;
  category: CategorySlug;
  short: string;
  description: string;
  lat: number;
  lng: number;
  address: string;
  durationMin: number;
  indoor: boolean;
  kids: boolean;
  paid: boolean;
  minAge?: number;
  tags: string[];
  accessibility: Accessibility;
  hours: Hours;
  freeDays: Weekday[];
  relations: Relation[];
  parentSlug?: string;
  officialUrl?: string;
  wikipediaUrl?: string;
  wikidataId?: string;
  photo: Photo | null;
  status: AttractionStatus;
  sources: { info: DataSource; hours: DataSource; accessibility: DataSource };
};
export type AttractionDetail = Attraction & {
  parent: { slug: string; name: string } | null;
  parts: Attraction[];
  nearby: (Attraction & { distanceKm: number })[];
  related: (Relation & { name: string })[];
  events: EventItem[];
};
export type EventItem = {
  id: string;
  attractionSlug: string;
  title: string;
  description: string;
  weekday: Weekday | null; // null: every day
  start: string;
  durationMin: number;
  demo: boolean;
};

export type TicketVariant = 'normalny' | 'ulgowy' | 'rodzinny';
export type TicketOffer = {
  id: string; // `${attractionSlug}-${variant}`
  attractionSlug: string;
  attractionName: string;
  variant: TicketVariant;
  label: string;
  conditions: string;
  price: Money;
  source: DataSource;
};
export type AdminOffer = TicketOffer & { sourcePrice: Money; markupPercent: number; active: boolean };
export type TicketsForDate = { offers: TicketOffer[]; freeEntry: boolean; closed: boolean; note: string | null };
export type QuotedLine = {
  offerId: string;
  visitDate: IsoDate;
  title: string;
  price: Money;
  ok: boolean;
  note: string | null;
};
export type Group = { adults: number; childrenAges: number[] };
export type SuggestedLine = {
  offerId: string;
  qty: number;
  label: string;
  attractionName: string;
  unitPrice: Money;
  visitDate: IsoDate;
};
export type TicketSuggestion = { lines: SuggestedLine[]; total: Money; notes: string[] };

export type Tour = {
  slug: string;
  name: string;
  description: string;
  audience: string;
  stops: Attraction[];
  walkKm: number;
  walkMin: number;
  visitMin: number;
  totalMin: number;
  paidStops: number;
};

export type InsurancePlan = {
  id: 'basic' | 'extended' | 'family';
  name: string;
  perPerson: boolean; // false: flat price per day for the whole group
  dayPrice: Money;
  coverage: string[];
  exclusions: string[];
  total: Money | null; // computed when people and days are given
};

export type Pace = 'relaxed' | 'normal' | 'intense';
export type Budget = 'low' | 'medium' | 'high';
export type PlanRequest = {
  startDate: IsoDate;
  days: number; // 1-5
  adults: number; // 0-10
  childrenAges: number[]; // up to 10 children aged 0-17
  interests: CategorySlug[]; // empty: everything
  pace: Pace;
  budget: Budget;
  needs: { wheelchair: boolean; stroller: boolean };
  rain: boolean;
  startTime: string; // 'HH:MM'
  maxHoursPerDay?: number; // 2-12, overrides the pace limit
  mustSee: string[]; // slugs, up to 20
  avoid: string[]; // slugs, up to 20
};
export type PlanItem =
  | {
      kind: 'visit';
      start: string;
      end: string;
      slug: string;
      name: string;
      short: string;
      lat: number;
      lng: number;
      photo: Photo | null;
      paid: boolean;
      freeEntry: boolean;
      warning: string | null;
      event: string | null;
    }
  | { kind: 'walk'; minutes: number; km: number }
  | { kind: 'break'; label: string; start: string; end: string };
export type PlanDay = { date: IsoDate; stops: string[]; items: PlanItem[]; walkKm: number };
export type Plan = { days: PlanDay[]; skipped: { slug: string; name: string; reason: string }[]; notes: string[] };
export type Proposal = {
  understood: boolean;
  reply: string;
  changes: string[];
  request: PlanRequest | null;
  plan: Plan | null;
};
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

export type User = { id: string; email: string | null; name: string; role: 'user' | 'admin'; guest: boolean };
export type AuthResult = { token: string; user: User };

export type OrderItemInput =
  | { type: 'ticket'; offerId: string; qty: number; visitDate: IsoDate }
  | { type: 'insurance'; planId: InsurancePlan['id']; people: number; days: number; startDate: IsoDate };
export type OrderLine = {
  type: 'ticket' | 'insurance';
  title: string;
  details: string;
  attractionSlug: string | null;
  visitDate: IsoDate | null;
  qty: number;
  unitPrice: Money;
  total: Money;
  conditions: string;
};
export type Ticket = { code: string; lineIndex: number; title: string; visitDate: IsoDate };
export type OrderStatus = 'paid' | 'failed' | 'cancelled';
export type Order = {
  id: string;
  number: string; // 'KRK-7F3K2'
  createdAt: string;
  status: OrderStatus;
  total: Money;
  lines: OrderLine[];
  tickets: Ticket[];
  cancellableUntil: IsoDate | null;
};
export type TicketCheck = { valid: boolean; title: string; visitDate: IsoDate; status: OrderStatus };

export type ReviewTag =
  | 'warto'
  | 'dla-dzieci'
  | 'piekne-widoki'
  | 'dobra-organizacja'
  | 'latwy-dostep'
  | 'kolejki'
  | 'tloczno'
  | 'drogo'
  | 'krotko'
  | 'trudny-dojazd';
export type Review = {
  id: string;
  attractionSlug: string;
  rating: 1 | 2 | 3 | 4 | 5;
  tags: ReviewTag[];
  text: string;
  authorName: string;
  createdAt: string;
  demo: boolean;
  mine: boolean;
};
export type ReviewSummary = {
  count: number;
  average: number | null;
  pros: { tag: ReviewTag; count: number }[];
  cons: { tag: ReviewTag; count: number }[];
};
export type ReviewsResponse = { summary: ReviewSummary; reviews: Review[] };

export type AdminSummary = {
  paidOrders: number;
  cancelledOrders: number;
  failedOrders: number;
  revenue: Money;
  cost: Money;
  profit: Money;
  markupPercent: number;
  byAttraction: { name: string; tickets: number; revenue: Money; profit: Money }[];
};
export type AdminOrder = Order & { userName: string; cost: Money; profit: Money };
export type ImportResult = { result: 'created' | 'updated'; attraction: Attraction };
