import type { Attraction } from '../attractions/attractions.contract';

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
