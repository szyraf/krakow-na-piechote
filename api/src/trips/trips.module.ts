import { Module } from '@nestjs/common';
import { AttractionsModule } from '../attractions/attractions.module';
import { AuthModule } from '../auth/auth.module';
import { PlannerModule } from '../planner/planner.module';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';

@Module({
  imports: [AuthModule, PlannerModule, AttractionsModule],
  controllers: [TripsController],
  providers: [TripsService],
  exports: [TripsService],
})
export class TripsModule {}
