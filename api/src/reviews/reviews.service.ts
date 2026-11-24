import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AttractionsService } from '../attractions/attractions.service';
import { AuthService } from '../auth/auth.service';
import type { Review, ReviewsResponse, ReviewSummary, ReviewTag, User } from '../contract';
import { DatabaseService } from '../database/database.service';
import type { StoredReview } from '../database/tables';

export type ReviewInput = { attractionSlug: string; rating: Review['rating']; tags: ReviewTag[]; text: string };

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

@Injectable()
export class ReviewsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly auth: AuthService,
    private readonly attractions: AttractionsService,
  ) {}

  /** Newest first (rows are appended). `viewer` only decides which reviews are marked as `mine`. */
  forAttraction(attractionSlug: string, viewer: User | null): ReviewsResponse {
    const reviews = this.db.data.reviews
      .filter((r) => r.attractionSlug === attractionSlug)
      .reverse();
    const sum = reviews.reduce((total, r) => total + r.rating, 0);
    return {
      summary: {
        count: reviews.length,
        average: reviews.length > 0 ? Math.round((sum / reviews.length) * 10) / 10 : null,
        pros: topTags(reviews, PROS),
        cons: topTags(reviews, CONS),
      },
      reviews: reviews.map((r) => this.toPublic(r, viewer)),
    };
  }

  /** One review per user and attraction: a second one replaces the first. */
  save(user: User, input: ReviewInput): Review {
    const status = this.attractions.find(input.attractionSlug)?.status;
    if (!status || status === 'draft') throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    if (status === 'archived') throw new BadRequestException('Tej atrakcji nie ma już w ofercie, nie można dodać opinii.');
    const review: StoredReview = {
      id: randomUUID(),
      userId: user.id,
      attractionSlug: input.attractionSlug,
      rating: input.rating,
      tags: [...new Set(input.tags)],
      text: input.text.trim(),
      createdAt: new Date().toISOString(),
      demo: false,
    };
    this.db.data.reviews = this.db.data.reviews.filter(
      (r) => r.userId !== user.id || r.attractionSlug !== input.attractionSlug,
    );
    this.db.data.reviews.push(review);
    this.db.save();
    return this.toPublic(review, user);
  }

  /** The author removes their own review, an administrator any. Someone else's review looks like a missing one. */
  remove(user: User, id: string): void {
    const review = this.db.data.reviews.find((r) => r.id === id);
    if (!review || (review.userId !== user.id && user.role !== 'admin'))
      throw new NotFoundException('Nie znaleziono takiej opinii.');
    this.db.data.reviews = this.db.data.reviews.filter((r) => r !== review);
    this.db.save();
  }

  private toPublic({ userId, ...review }: StoredReview, viewer: User | null): Review {
    return {
      ...review,
      // A guest account is stored under the name "Gość".
      authorName: review.demo ? 'Opinia przykładowa' : this.auth.userName(userId),
      mine: viewer?.id === userId,
    };
  }
}
