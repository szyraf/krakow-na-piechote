import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AttractionCatalog } from '../../attractions/attraction-catalog';
import type { User } from '../../auth/auth.contract';
import { DatabaseService } from '../../database/database.service';
import type { StoredReview } from '../../database/tables';
import { ReviewView } from '../review-view';
import type { Review, ReviewTag } from '../reviews.contract';

type ReviewInput = { attractionSlug: string; rating: Review['rating']; tags: ReviewTag[]; text: string };

/** One review per user and attraction: a second one replaces the first. */
@Injectable()
export class SaveReviewHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly attractions: AttractionCatalog,
    private readonly view: ReviewView,
  ) {}

  execute(user: User, input: ReviewInput): Review {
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
    return this.view.toPublic(review, user);
  }
}
