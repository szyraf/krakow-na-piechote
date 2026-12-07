import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { parse } from '../common';
import { Mediator } from '../mediator/mediator';
import { ListInsurancePlansQuery } from './handlers/list-insurance-plans.handler';

// Query values arrive as text, so the ranges (1-20 people, 1-30 days) are checked by pattern.
const querySchema = z.object({
  people: z.string().regex(/^([1-9]|1\d|20)$/, 'Liczba osób musi być od 1 do 20.').optional(),
  days: z.string().regex(/^([1-9]|[12]\d|30)$/, 'Liczba dni musi być od 1 do 30.').optional(),
});

@Controller('insurance')
export class InsuranceController {
  constructor(private readonly mediator: Mediator) {}

  @Get()
  list(@Query() query: unknown) {
    const { people, days } = parse(querySchema, query);
    return this.mediator.send(new ListInsurancePlansQuery(people ? Number(people) : undefined, days ? Number(days) : undefined));
  }
}
