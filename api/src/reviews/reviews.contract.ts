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
