import { Module } from '@nestjs/common';
import { AttractionsModule } from '../attractions/attractions.module';
import { FindAlternativesHandler } from './handlers/find-alternatives.handler';
import { GeneratePlanHandler } from './handlers/generate-plan.handler';
import { ReschedulePlanHandler } from './handlers/reschedule-plan.handler';
import { PlannerController } from './planner.controller';

@Module({
  imports: [AttractionsModule],
  controllers: [PlannerController],
  providers: [GeneratePlanHandler, ReschedulePlanHandler, FindAlternativesHandler],
  exports: [
    GeneratePlanHandler, // assistant proposals
    ReschedulePlanHandler, // saved trips
  ],
})
export class PlannerModule {}
