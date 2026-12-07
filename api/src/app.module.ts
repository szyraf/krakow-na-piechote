import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { AssistantModule } from './assistant/assistant.module';
import { AttractionsModule } from './attractions/attractions.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { InsuranceModule } from './insurance/insurance.module';
import { MediatorModule } from './mediator/mediator.module';
import { OrdersModule } from './orders/orders.module';
import { PlannerModule } from './planner/planner.module';
import { ReviewsModule } from './reviews/reviews.module';
import { TicketsModule } from './tickets/tickets.module';
import { ToursModule } from './tours/tours.module';
import { TripsModule } from './trips/trips.module';

// One application, split into modules by business function. Controllers and handlers send requests
// (queries and commands) through the mediator; each request has exactly one handler.
// Modules export no providers: another module is used only by sending one of its requests.
@Module({
  imports: [
    DatabaseModule,
    MediatorModule,
    AuthModule,
    AttractionsModule,
    TicketsModule,
    ToursModule,
    InsuranceModule,
    OrdersModule,
    PlannerModule,
    AssistantModule,
    TripsModule,
    ReviewsModule,
    AdminModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
