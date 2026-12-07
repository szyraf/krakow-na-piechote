import type { CategorySlug } from '../attractions/attractions.contract';
import type { IsoDate, Photo } from '../shared.contract';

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
