import { Module } from '@nestjs/common';
import { AttractionsModule } from '../attractions/attractions.module';
import { GetTourHandler } from './handlers/get-tour.handler';
import { ListToursHandler } from './handlers/list-tours.handler';
import { ToursController } from './tours.controller';

@Module({
  imports: [AttractionsModule],
  controllers: [ToursController],
  providers: [ListToursHandler, GetTourHandler],
})
export class ToursModule {}
