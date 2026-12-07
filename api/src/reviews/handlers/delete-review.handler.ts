import { Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '../../auth/auth.contract';
import { DatabaseService } from '../../database/database.service';
import { Handles, Request, type RequestHandler } from '../../mediator/mediator';

/** The author removes their own review, an administrator any. Someone else's review looks like a missing one. */
export class DeleteReviewCommand extends Request<void> {
  constructor(
    readonly user: User,
    readonly id: string,
  ) {
    super();
  }
}

@Injectable()
@Handles(DeleteReviewCommand)
export class DeleteReviewHandler implements RequestHandler<DeleteReviewCommand> {
  constructor(private readonly db: DatabaseService) {}

  execute({ user, id }: DeleteReviewCommand): void {
    const review = this.db.data.reviews.find((r) => r.id === id);
    if (!review || (review.userId !== user.id && user.role !== 'admin'))
      throw new NotFoundException('Nie znaleziono takiej opinii.');
    this.db.data.reviews = this.db.data.reviews.filter((r) => r !== review);
    this.db.save();
  }
}
