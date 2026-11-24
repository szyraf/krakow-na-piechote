import { Module } from '@nestjs/common';
import { AttractionsModule } from '../attractions/attractions.module';
import { PlannerModule } from '../planner/planner.module';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';

@Module({
  imports: [PlannerModule, AttractionsModule],
  controllers: [AssistantController],
  providers: [AssistantService],
  exports: [AssistantService],
})
export class AssistantModule {}
