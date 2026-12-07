import { Controller, Get, Param } from '@nestjs/common';
import { Mediator } from '../mediator/mediator';
import { GetTourQuery } from './handlers/get-tour.handler';
import { ListToursQuery } from './handlers/list-tours.handler';

@Controller('tours')
export class ToursController {
  constructor(private readonly mediator: Mediator) {}

  @Get()
  list() {
    return this.mediator.send(new ListToursQuery());
  }

  @Get(':slug')
  find(@Param('slug') slug: string) {
    return this.mediator.send(new GetTourQuery(slug));
  }
}
