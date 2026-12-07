import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../auth/auth.contract';
import { AuthGuard, bearerToken, CurrentUser } from '../auth/guards';
import { FindSessionUserHandler } from '../auth/handlers/find-session-user.handler';
import { parse, zSlug } from '../common';
import { DeleteReviewHandler } from './handlers/delete-review.handler';
import { ListReviewsHandler } from './handlers/list-reviews.handler';
import { SaveReviewHandler } from './handlers/save-review.handler';

const listSchema = z.object({ attraction: zSlug });
const reviewSchema = z.object({
  attractionSlug: zSlug,
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  tags: z
    .array(
      z.enum([
        'warto',
        'dla-dzieci',
        'piekne-widoki',
        'dobra-organizacja',
        'latwy-dostep',
        'kolejki',
        'tloczno',
        'drogo',
        'krotko',
        'trudny-dojazd',
      ]),
    )
    .max(5, 'Wybierz najwyżej 5 etykiet.'),
  text: z.string().trim().max(500, 'Opinia może mieć najwyżej 500 znaków.'),
});

@Controller('reviews')
export class ReviewsController {
  constructor(
    private readonly listReviews: ListReviewsHandler,
    private readonly saveReview: SaveReviewHandler,
    private readonly deleteReview: DeleteReviewHandler,
    private readonly findSessionUser: FindSessionUserHandler,
  ) {}

  // Public. A session is optional and only marks the viewer's own review.
  @Get()
  list(@Query() query: unknown, @Req() req: Parameters<typeof bearerToken>[0]) {
    return this.listReviews.execute(parse(listSchema, query).attraction, this.findSessionUser.execute(bearerToken(req)));
  }

  @Post()
  @UseGuards(AuthGuard)
  save(@CurrentUser() user: User, @Body() body: unknown) {
    return this.saveReview.execute(user, parse(reviewSchema, body));
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  remove(@CurrentUser() user: User, @Param('id') id: string) {
    this.deleteReview.execute(user, id);
  }
}
