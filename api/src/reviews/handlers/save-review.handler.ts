import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { FindAttractionQuery } from '../../attractions/handlers/find-attraction.handler';
import type { User } from '../../auth/auth.contract';
import { DatabaseService } from '../../database/database.service';
import type { StoredReview } from '../../database/tables';
import { Handles, Mediator, Request, type RequestHandler } from '../../mediator/mediator';
import { ReviewView } from '../review-view';
import type { Review, ReviewTag } from '../reviews.contract';

type ReviewInput = { attractionSlug: string; rating: Review['rating']; tags: ReviewTag[]; text: string };

/** One review per user and attraction: a second one replaces the first. */
export class SaveReviewCommand extends Request<Review> {
  constructor(
    readonly user: User,
    readonly input: ReviewInput,
  ) {
    super();
  }
}

@Injectable()
@Handles(SaveReviewCommand)
export class SaveReviewHandler implements RequestHandler<SaveReviewCommand> {
  constructor(
    private readonly db: DatabaseService,
    private readonly mediator: Mediator,
    private readonly view: ReviewView,
  ) {}

  execute({ user, input }: SaveReviewCommand): Review {
    const status = this.mediator.send(new FindAttractionQuery(input.attractionSlug))?.status;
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
