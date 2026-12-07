import { Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '../../auth/auth.contract';
import { DatabaseService } from '../../database/database.service';

/** The author removes their own review, an administrator any. Someone else's review looks like a missing one. */
@Injectable()
export class DeleteReviewHandler {
  constructor(private readonly db: DatabaseService) {}

  execute(user: User, id: string): void {
    const review = this.db.data.reviews.find((r) => r.id === id);
    if (!review || (review.userId !== user.id && user.role !== 'admin'))
      throw new NotFoundException('Nie znaleziono takiej opinii.');
    this.db.data.reviews = this.db.data.reviews.filter((r) => r !== review);
    this.db.save();
  }
}
