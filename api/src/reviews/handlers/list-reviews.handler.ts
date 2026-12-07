import { Injectable } from '@nestjs/common';
import type { User } from '../../auth/auth.contract';
import { DatabaseService } from '../../database/database.service';
import type { StoredReview } from '../../database/tables';
import { ReviewView } from '../review-view';
import type { ReviewsResponse, ReviewSummary, ReviewTag } from '../reviews.contract';

const PROS: ReviewTag[] = ['warto', 'dla-dzieci', 'piekne-widoki', 'dobra-organizacja', 'latwy-dostep'];
const CONS: ReviewTag[] = ['kolejki', 'tloczno', 'drogo', 'krotko', 'trudny-dojazd'];

/** The three most frequent tags of one group. Ties keep the order of the group. */
function topTags(reviews: StoredReview[], group: ReviewTag[]): ReviewSummary['pros'] {
  return group
    .map((tag) => ({ tag, count: reviews.filter((r) => r.tags.includes(tag)).length }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
}

/** Reviews of one attraction with a summary, newest first (rows are appended). */
@Injectable()
export class ListReviewsHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly view: ReviewView,
  ) {}

  execute(attractionSlug: string, viewer: User | null): ReviewsResponse {
    const reviews = this.db.data.reviews.filter((r) => r.attractionSlug === attractionSlug).reverse();
    const sum = reviews.reduce((total, r) => total + r.rating, 0);
    return {
      summary: {
        count: reviews.length,
        average: reviews.length > 0 ? Math.round((sum / reviews.length) * 10) / 10 : null,
        pros: topTags(reviews, PROS),
        cons: topTags(reviews, CONS),
      },
      reviews: reviews.map((r) => this.view.toPublic(r, viewer)),
    };
  }
}
