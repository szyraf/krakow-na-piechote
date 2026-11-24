import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, AuthService, bearerToken, CurrentUser } from '../auth/auth.service';
import { parse, zSlug } from '../common';
import type { User } from '../contract';
import { ReviewsService } from './reviews.service';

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
    private readonly reviews: ReviewsService,
    private readonly auth: AuthService,
  ) {}

  // Public. A session is optional and only marks the viewer's own review.
  @Get()
  list(@Query() query: unknown, @Req() req: Parameters<typeof bearerToken>[0]) {
    return this.reviews.forAttraction(parse(listSchema, query).attraction, this.auth.userForToken(bearerToken(req)));
  }

  @Post()
  @UseGuards(AuthGuard)
  save(@CurrentUser() user: User, @Body() body: unknown) {
    return this.reviews.save(user, parse(reviewSchema, body));
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthGuard)
  remove(@CurrentUser() user: User, @Param('id') id: string) {
    this.reviews.remove(user, id);
  }
}
