import type { DataSource, Photo, Status4, Weekday } from '../shared.contract';

export type CategorySlug = 'zabytki' | 'koscioly' | 'muzea' | 'parki-i-widoki' | 'place-i-dzielnice';
export type Category = { slug: CategorySlug; name: string; description: string; count: number };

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

export type ImportResult = { result: 'created' | 'updated'; attraction: Attraction };
