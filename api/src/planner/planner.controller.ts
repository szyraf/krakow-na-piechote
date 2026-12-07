import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { parse, zSlug } from '../common';
import { FindAlternativesHandler } from './handlers/find-alternatives.handler';
import { GeneratePlanHandler } from './handlers/generate-plan.handler';
import { ReschedulePlanHandler } from './handlers/reschedule-plan.handler';
import { daysSchema, planRequestSchema } from './planner.schemas';

const rescheduleSchema = z.object({ request: planRequestSchema, days: daysSchema });
const alternativesSchema = z.object({ request: planRequestSchema, days: daysSchema, slug: zSlug });

@Controller('planner')
export class PlannerController {
  constructor(
    private readonly generatePlan: GeneratePlanHandler,
    private readonly reschedulePlan: ReschedulePlanHandler,
    private readonly findAlternatives: FindAlternativesHandler,
  ) {}

  @Post('generate')
  @HttpCode(200)
  generate(@Body() body: unknown) {
    return this.generatePlan.execute(parse(planRequestSchema, body));
  }

  @Post('reschedule')
  @HttpCode(200)
  reschedule(@Body() body: unknown) {
    const { request, days } = parse(rescheduleSchema, body);
    return this.reschedulePlan.execute(request, days);
  }

  @Post('alternatives')
  @HttpCode(200)
  alternatives(@Body() body: unknown) {
    const { request, days, slug } = parse(alternativesSchema, body);
    return this.findAlternatives.execute(request, days, slug);
  }
}
