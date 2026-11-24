import { Controller, Get, Param } from '@nestjs/common';
import { ToursService } from './tours.service';

@Controller('tours')
export class ToursController {
  constructor(private readonly tours: ToursService) {}

  @Get()
  list() {
    return this.tours.list();
  }

  @Get(':slug')
  find(@Param('slug') slug: string) {
    return this.tours.find(slug);
  }
}
