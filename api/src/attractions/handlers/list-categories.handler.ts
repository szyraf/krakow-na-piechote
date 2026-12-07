import { Injectable } from '@nestjs/common';
import { categories } from '../../database/seed/attractions';
import { AttractionCatalog } from '../attraction-catalog';
import type { Category } from '../attractions.contract';

/** Categories with the number of active top-level attractions in each. */
@Injectable()
export class ListCategoriesHandler {
  constructor(private readonly catalog: AttractionCatalog) {}

  execute(): Category[] {
    const topLevel = this.catalog.active().filter((a) => !a.parentSlug);
    return categories.map((c) => ({ ...c, count: topLevel.filter((a) => a.category === c.slug).length }));
  }
}
