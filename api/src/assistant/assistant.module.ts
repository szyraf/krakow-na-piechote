import { Module } from '@nestjs/common';
import { AttractionsModule } from '../attractions/attractions.module';
import { PlannerModule } from '../planner/planner.module';
import { AssistantController } from './assistant.controller';
import { ProposeChangesHandler } from './handlers/propose-changes.handler';

@Module({
  imports: [PlannerModule, AttractionsModule],
  controllers: [AssistantController],
  providers: [ProposeChangesHandler],
})
export class AssistantModule {}
