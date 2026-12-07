import { Module } from '@nestjs/common';
import { GetTourHandler } from './handlers/get-tour.handler';
import { ListToursHandler } from './handlers/list-tours.handler';
import { ToursController } from './tours.controller';

@Module({
  controllers: [ToursController],
  providers: [ListToursHandler, GetTourHandler],
})
export class ToursModule {}
