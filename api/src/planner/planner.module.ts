import { Module } from '@nestjs/common';
import { FindAlternativesHandler } from './handlers/find-alternatives.handler';
import { GeneratePlanHandler } from './handlers/generate-plan.handler';
import { ReschedulePlanHandler } from './handlers/reschedule-plan.handler';
import { PlannerController } from './planner.controller';

// Other modules reach this one only through the mediator: GeneratePlanQuery (assistant), ReschedulePlanQuery (trips).
@Module({
  controllers: [PlannerController],
  providers: [GeneratePlanHandler, ReschedulePlanHandler, FindAlternativesHandler],
})
export class PlannerModule {}
