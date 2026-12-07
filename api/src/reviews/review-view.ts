import { Injectable } from '@nestjs/common';
import type { User } from '../auth/auth.contract';
import { GetUserNameHandler } from '../auth/handlers/get-user-name.handler';
import type { StoredReview } from '../database/tables';
import type { Review } from './reviews.contract';

/** The public shape of a review. `viewer` only decides whether it is marked as `mine`. */
@Injectable()
export class ReviewView {
  constructor(private readonly getUserName: GetUserNameHandler) {}

  toPublic({ userId, ...review }: StoredReview, viewer: User | null): Review {
    return {
      ...review,
      // A guest account is stored under the name "Gość".
      authorName: review.demo ? 'Opinia przykładowa' : this.getUserName.execute(userId),
      mine: viewer?.id === userId,
    };
  }
}
