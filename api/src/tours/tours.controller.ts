import { Controller, Get, Param } from '@nestjs/common';
import { GetTourHandler } from './handlers/get-tour.handler';
import { ListToursHandler } from './handlers/list-tours.handler';

@Controller('tours')
export class ToursController {
  constructor(
    private readonly listTours: ListToursHandler,
    private readonly getTour: GetTourHandler,
  ) {}

  @Get()
  list() {
    return this.listTours.execute();
  }

  @Get(':slug')
  find(@Param('slug') slug: string) {
    return this.getTour.execute(slug);
  }
}
