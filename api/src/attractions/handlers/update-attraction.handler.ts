import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AttractionCatalog } from '../attraction-catalog';
import type { Attraction } from '../attractions.contract';

@Injectable()
export class UpdateAttractionHandler {
  constructor(
    private readonly db: DatabaseService,
    private readonly catalog: AttractionCatalog,
  ) {}

  execute(slug: string, patch: Partial<Attraction>): Attraction {
    const a = this.catalog.find(slug);
    if (!a) throw new NotFoundException('Nie znaleziono takiej atrakcji.');
    Object.assign(a, patch);
    this.db.save();
    return a;
  }
}
