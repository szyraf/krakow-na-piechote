import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../auth/auth.contract';
import { AuthGuard, bearerToken, CurrentUser } from '../auth/guards';
import { FindSessionUserQuery } from '../auth/handlers/find-session-user.handler';
import { parse, zSlug } from '../common';
import { Mediator } from '../mediator/mediator';
import { DeleteReviewCommand } from './handlers/delete-review.handler';
import { ListReviewsQuery } from './handlers/list-reviews.handler';
import { SaveReviewCommand } from './handlers/save-review.handler';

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
  constructor(private readonly mediator: Mediator) {}

  // Public. A session is optional and only marks the viewer's own review.
  @Get()
  list(@Query() query: unknown, @Req() req: Parameters<typeof bearerToken>[0]) {
    const viewer = this.mediator.send(new FindSessionUserQuery(bearerToken(req)));
    return this.mediator.send(new ListReviewsQuery(parse(listSchema, query).attraction, viewer));
  }

  @Post()
  @UseGuards(AuthGuard)
  save(@CurrentUser() user: User, @Body() body: unknown) {
    return this.mediator.send(new SaveReviewCommand(user, parse(reviewSchema, body)));
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  remove(@CurrentUser() user: User, @Param('id') id: string) {
    this.mediator.send(new DeleteReviewCommand(user, id));
  }
}
