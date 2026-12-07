import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { parse, zSlug } from '../common';
import { Mediator } from '../mediator/mediator';
import { FindAlternativesQuery } from './handlers/find-alternatives.handler';
import { GeneratePlanQuery } from './handlers/generate-plan.handler';
import { ReschedulePlanQuery } from './handlers/reschedule-plan.handler';
import { daysSchema, planRequestSchema } from './planner.schemas';

const rescheduleSchema = z.object({ request: planRequestSchema, days: daysSchema });
const alternativesSchema = z.object({ request: planRequestSchema, days: daysSchema, slug: zSlug });

@Controller('planner')
export class PlannerController {
  constructor(private readonly mediator: Mediator) {}

  @Post('generate')
  @HttpCode(200)
  generate(@Body() body: unknown) {
    return this.mediator.send(new GeneratePlanQuery(parse(planRequestSchema, body)));
  }

  @Post('reschedule')
  @HttpCode(200)
  reschedule(@Body() body: unknown) {
    const { request, days } = parse(rescheduleSchema, body);
    return this.mediator.send(new ReschedulePlanQuery(request, days));
  }

  @Post('alternatives')
  @HttpCode(200)
  alternatives(@Body() body: unknown) {
    const { request, days, slug } = parse(alternativesSchema, body);
    return this.mediator.send(new FindAlternativesQuery(request, days, slug));
  }
}
