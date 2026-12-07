import { z } from 'zod';
import { zDate, zSlug, zTime } from '../common';

// Request bodies that carry a plan. Shared with the trips and assistant controllers, which accept the same shapes.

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
