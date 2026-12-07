import { Module } from '@nestjs/common';
import { AttractionsModule } from '../attractions/attractions.module';
import { AuthModule } from '../auth/auth.module';
import { DeleteReviewHandler } from './handlers/delete-review.handler';
import { ListReviewsHandler } from './handlers/list-reviews.handler';
import { SaveReviewHandler } from './handlers/save-review.handler';
import { ReviewView } from './review-view';
import { ReviewsController } from './reviews.controller';

@Module({
  imports: [AuthModule, AttractionsModule],
  controllers: [ReviewsController],
  providers: [ReviewView, ListReviewsHandler, SaveReviewHandler, DeleteReviewHandler],
})
export class ReviewsModule {}
