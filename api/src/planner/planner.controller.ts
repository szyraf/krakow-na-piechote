import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { parse, zDate, zSlug, zTime } from '../common';
import { PlannerService } from './planner.service';

const slugs = z.array(zSlug).max(20, 'Lista może mieć najwyżej 20 miejsc.');

export const planRequestSchema = z.object({
  startDate: zDate,
  days: z.number().int().min(1, 'Plan obejmuje od 1 do 5 dni.').max(5, 'Plan obejmuje od 1 do 5 dni.'),
  adults: z.number().int().min(0).max(10, 'Grupa może mieć najwyżej 10 dorosłych.'),
  childrenAges: z.array(z.number().int().min(0).max(17, 'Wiek dziecka to od 0 do 17 lat.')).max(10, 'Grupa może mieć najwyżej 10 dzieci.'),
  interests: z.array(z.enum(['zabytki', 'koscioly', 'muzea', 'parki-i-widoki', 'place-i-dzielnice'])).max(5),
  pace: z.enum(['relaxed', 'normal', 'intense']),
  budget: z.enum(['low', 'medium', 'high']),
  needs: z.object({ wheelchair: z.boolean(), stroller: z.boolean() }),
  rain: z.boolean(),
  startTime: zTime,
  maxHoursPerDay: z
    .number()
    .int()
    .min(2, 'Dzień zwiedzania trwa od 2 do 12 godzin.')
    .max(12, 'Dzień zwiedzania trwa od 2 do 12 godzin.')
    .optional(),
  mustSee: slugs,
  avoid: slugs,
});

export const daysSchema = z
  .array(z.array(zSlug).max(15, 'Jeden dzień może mieć najwyżej 15 miejsc.'))
  .max(5, 'Plan obejmuje od 1 do 5 dni.');

const rescheduleSchema = z.object({ request: planRequestSchema, days: daysSchema });
const alternativesSchema = z.object({ request: planRequestSchema, days: daysSchema, slug: zSlug });

@Controller('planner')
export class PlannerController {
  constructor(private readonly planner: PlannerService) {}

  @Post('generate')
  @HttpCode(200)
  generate(@Body() body: unknown) {
    return this.planner.generate(parse(planRequestSchema, body));
  }

  @Post('reschedule')
  @HttpCode(200)
  reschedule(@Body() body: unknown) {
    const { request, days } = parse(rescheduleSchema, body);
    return this.planner.reschedule(request, days);
  }

  @Post('alternatives')
  @HttpCode(200)
  alternatives(@Body() body: unknown) {
    const { request, days, slug } = parse(alternativesSchema, body);
    return this.planner.alternatives(request, days, slug);
  }
}
